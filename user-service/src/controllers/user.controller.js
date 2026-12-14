const asyncHandler = require("../utils/asyncHandler");
const { BadRequestError } = require("../utils/error");
const userService = require("../services/user.service");


exports.getProfile = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    if (!userId) {
        throw new BadRequestError("User ID is missing in the request.");
    }

    const user = await userService.getProfile(userId);

    return res.status(200).json({
        success: true,
        message: "User profile retrieved successfully.",
        user: user,
    });
})

exports.updateProfile = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    if (!userId) {
        throw new BadRequestError("User ID is missing in the request.");
    }

    const updateData = {};
    for (const field of ["firstName", "lastName"]) {
        if (req.body[field] !== undefined) {
            if (typeof req.body[field] !== "string" || !req.body[field].trim()) {
                throw new BadRequestError(`${field} must be a non-empty string.`);
            }
            updateData[field] = req.body[field].trim();
        }
    }

    if (Object.keys(updateData).length === 0) {
        throw new BadRequestError("Provide at least one field: firstName or lastName.");
    }

    const updatedUser = await userService.updateProfile(userId, updateData);

    return res.status(200).json({
        success: true,
        message: "User profile updated successfully.",
        user: updatedUser,
    });
})

exports.deleteProfile = asyncHandler(async (req, res) => {
    const userId = req.user.id;
    if (!userId) {
        throw new BadRequestError("User ID is missing in the request.");
    }

    await userService.deleteProfile(userId);

    return res.status(200).json({
        success: true,
        message: "User profile deleted successfully.",
    });
})