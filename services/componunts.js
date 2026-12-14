const { isAdminUser } = require('../middleware/admin.middleware');

// -------------------------------
// GET COMPONENTS BASED ON ROLE (BANK DB)
exports.getComponunts = async (req, res) => {
    try {
        const ROLE_ID = req.user.ROLE_ID;

        if (!ROLE_ID) {
            return res.status(400).send({
                code: 400,
                message: 'ROLE_ID is missing in user context'
            });
        }

        const q = `
            SELECT *
            FROM component_master
            WHERE ROLE_ID = ?
            ORDER BY SEQ
        `;

        const [rows] = await req.db.promise().query(q, [ROLE_ID]);
        const isAdmin = await isAdminUser(req);

        let components = rows || [];
        if (isAdmin) {
            const hasAddressMaster = components.some(
                (item) => String(item.ROUTE || '').replace(/^\/+/, '').toLowerCase() === 'address-master'
            );
            if (!hasAddressMaster) {
                const maxSeq = components.reduce((max, item) => Math.max(max, Number(item.SEQ) || 0), 0);
                components = [
                    ...components,
                    {
                        ID: 9999,
                        NAME: 'Address Master',
                        ROUTE: '/address-master',
                        ICON: 'environment',
                        ROLE_ID: ROLE_ID,
                        SEQ: maxSeq + 1
                    }
                ];
            }
        } else {
            components = components.filter(
                (item) => String(item.ROUTE || '').replace(/^\/+/, '').toLowerCase() !== 'address-master'
            );
        }

        return res.send({
            code: 200,
            message: 'ok',
            data: components
        });

    } catch (error) {
        console.error('❌ GET COMPONENTS ERROR:', error);
        return res.status(500).send({
            code: 500,
            message: 'Failed to get component details'
        });
    }
};
