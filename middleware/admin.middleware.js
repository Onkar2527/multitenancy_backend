const db = require('../utilities/dbModule');

/**
 * Checks whether the authenticated user holds an Admin role.
 * Matches ROLE_ID === 4 or any role in role_master whose NAME contains 'admin'.
 */
async function isAdminUser(req) {
    const roleId = Number(req.user?.ROLE_ID);
    if (!roleId) return false;
    if (roleId === 4) return true;

    try {
        const rows = await db.executeMasterQuery(
            'SELECT ID, NAME FROM role_master WHERE ID = ?',
            [roleId]
        );
        if (rows && rows.length > 0) {
            const roleName = String(rows[0].NAME || '').toLowerCase();
            return roleName.includes('admin');
        }
    } catch (error) {
        console.error('❌ Role lookup error in isAdminUser:', error.message || error);
    }

    return false;
}

/**
 * Express middleware that restricts route access to Admin users only.
 */
async function requireAdmin(req, res, next) {
    try {
        const admin = await isAdminUser(req);
        if (!admin) {
            return res.status(403).send({
                code: 403,
                message: 'Access denied. Admin user only.'
            });
        }
        return next();
    } catch (error) {
        console.error('❌ Admin authorization error:', error);
        return res.status(500).send({
            code: 500,
            message: 'Internal server error'
        });
    }
}

module.exports = {
    isAdminUser,
    requireAdmin
};
