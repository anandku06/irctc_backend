const { config } = require("../config");
const { ServiceUnavailableError, GatewayTimeoutError } = require("../utils/error");



class CircuitBreaker {
    constructor(serviceName, threshold = config.CIRCUIT_BREAKER_THRESHOLD, timeout = config.CIRCUIT_BREAKER_TIMEOUT) {
        this.serviceName = serviceName;
        this.failureCount = 0;
        this.threshold = threshold;
        this.timeout = timeout;
        this.state = 'CLOSED'; // Possible states: CLOSED, OPEN, HALF_OPEN
        this.nextAttempt = Date.now();
    }

    async execute(request) {
        // Check the state of the circuit breaker
        if (this.state === 'OPEN') {
            // check if this attempt is after the timeout period
            if (Date.now() < this.nextAttempt) {
                throw new ServiceUnavailableError(`Service ${this.serviceName} is currently unavailable. Please try again later.`);
            }

            // Transition to HALF_OPEN state
            this.state = 'HALF_OPEN';
            logger.warn(`Circuit breaker for ${this.serviceName} is now HALF_OPEN. Testing service availability.`);
        }

        // Execute the request and handle success/failure
        try {
            const response = await request();
            this.onSuccess();
            return response;
        }
        catch (error) {
            this.onFailure();
            throw error;
        }
    }

    async onSuccess() {
        this.failureCount = 0;
        // If the circuit breaker was in HALF_OPEN state, transition back to CLOSED
        if (this.state === 'HALF_OPEN') {
            this.state = 'CLOSED';
            logger.info(`Circuit breaker for ${this.serviceName} is now CLOSED. Service is healthy.`);
        }
    }

    async onFailure() {
        this.failureCount += 1;
        if (this.failureCount >= this.threshold) {
            this.state = 'OPEN';
            this.nextAttempt = Date.now() + this.timeout;
            logger.error(`Circuit breaker for ${this.serviceName} is now OPEN. Service is unavailable.`);
        }
    }

    getState() {
        return {
            service: this.serviceName,
            state: this.state,
            failureCount: this.failureCount,
            nextAttempt: this.nextAttempt,
        }
    }
}

const circuitBreakers = {
    userService: new CircuitBreaker('user-service'),
    bookingService: new CircuitBreaker('booking-service'),
    searchService: new CircuitBreaker('search-service'),
}

// Function to get the circuit breaker for a specific service; 
// 
async function forwardRequest(serviceUrl, path, method, data, headers, circuitBreaker) {
    const url = `${serviceUrl}${path}`;

    const requestConfig = {
        method,
        url,
        timeout: config.SERVICE_TIMEOUT,
        headers: {
            ...headers,
            host: undefined, // Remove host header to avoid issues with some services
            'content-length': undefined, // Let axios set the content-length header
        },
        validateStatus: () => true, // Accept all status codes for custom handling
        maxRedirects: 5
    }

    if (method !== 'GET' && method !== 'DELETE' && data) {
        requestConfig.data = data;
    }

    if ((method === 'GET' || method === 'DELETE') && data) {
        requestConfig.params = data;
    }

    logger.debug(
        `Forwarding request to ${serviceUrl}${path} with method ${method} and data: ${JSON.stringify(data)}`
    )

    try {
        const response = await circuitBreaker.execute(() => axios(requestConfig));

        logger.debug(
            `Received response from ${serviceUrl}${path} with status ${response.status} and data: ${JSON.stringify(response.data)}`
        )

        return {
            status: response.status,
            data: response.data,
            headers: response.headers,
        }

    } catch (error) {
        logger.error(
            `Error forwarding request to ${serviceUrl}${path}: ${error.message}`
        )

        if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
            throw new GatewayTimeoutError(`Request to ${serviceUrl} timed out after ${config.SERVICE_TIMEOUT}ms.`);
        }

        if (error.code === 'ECONNREFUSED') {
            throw new ServiceUnavailableError(`Service ${serviceUrl} is currently unavailable. Please try again later.`);
        }

        if (error.response) {
            logger.error(
                `Service ${serviceUrl} responded with status ${error.response.status} and data: ${JSON.stringify(error.response.data)}`
            )

            return {
                status: error.response.status,
                data: error.response.data,
                headers: error.response.headers,
            }
        }

        logger.error(
            `Network error occurred while forwarding request to ${serviceUrl}${path}: ${error.message}`
        )

        throw new ServiceUnavailableError(`Service ${serviceUrl} is currently unavailable. Please try again later.`);
    }

}


// Proxy middleware to forward requests to the appropriate service based on the path

function createProxy(serviceName, serviceUrl) {
    const circuitBreaker = circuitBreakers[serviceName];
    if (!circuitBreaker) {
        throw new Error(`No circuit breaker found for service: ${serviceName}`);
    }

    return async (req, res, next) => {
        try {
            // extract the path after the service name
            const pathParts = req.path.split('/').filter(Boolean);
            const servicePath = pathParts.slice(1).join('/'); // Remove the service name from the path

            const result = await forwardRequest(
                serviceUrl,
                servicePath + (req.url.includes('?') ? req.url.substring(req.url.indexOf('?')) : ''), // Append query string if present
                req.method,
                req.body,
                req.headers,
                circuitBreaker
            )

            const excludedHeaders = ['transfer-encoding', 'keep-alive', 'connection', 'host'];
            Object.keys(result.headers).forEach((key) => {
                if (!excludedHeaders.includes(key.toLowerCase())) {
                    res.setHeader(key, result.headers[key]);
                }
            })

            res.status(result.status).send(result.data);

        } catch (error) {
            next(error); // Pass the error to the next middleware (error handler)
        }
    }
}


function getCircuitBreakerStatus() {
    return Object.values(circuitBreakers).map(cb => cb.getState());
}

module.exports = {
    createProxy,
    CircuitBreaker,
    circuitBreakers,
    getCircuitBreakerStatus
}