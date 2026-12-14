const REQUIRED_FIELDS = [
    'STATEID',
    'DISTRICTID',
    'DISTRICTDESC',
    'TALUKAID',
    'TALUKADESC',
    'CITYID',
    'CITYDESC',
    'AREAID',
    'AREADESC'
];

function extractAddressData(body = {}) {
    return {
        STATEID: String(body.STATEID ?? '').trim(),
        DISTRICTID: String(body.DISTRICTID ?? '').trim(),
        DISTRICTDESC: String(body.DISTRICTDESC ?? '').trim(),
        TALUKAID: String(body.TALUKAID ?? '').trim(),
        TALUKADESC: String(body.TALUKADESC ?? '').trim(),
        CITYID: String(body.CITYID ?? '').trim(),
        CITYDESC: String(body.CITYDESC ?? '').trim(),
        AREAID: String(body.AREAID ?? '').trim(),
        AREADESC: String(body.AREADESC ?? '').trim()
    };
}

function validateAddressFields(body = {}) {
    for (const field of REQUIRED_FIELDS) {
        if (body[field] === undefined || body[field] === null || String(body[field]).trim() === '') {
            return `${field} is mandatory`;
        }
    }
    return null;
}

/**
 * Creates missing District, Taluka, City, and Area records in the tenant's CBS DB.
 * Restricted to Admin users via requireAdmin middleware.
 */
exports.createAddress = async (req, res) => {
    let connection = null;
    try {
        const validationError = validateAddressFields(req.body);
        if (validationError) {
            return res.status(400).send({
                code: 400,
                error: validationError,
                message: validationError
            });
        }

        if (!req.cbsDb) {
            return res.status(400).send({
                code: 400,
                error: 'CBS database is not configured for this bank',
                message: 'CBS database is not configured for this bank'
            });
        }

        const data = extractAddressData(req.body);
        const insertStatus = {
            isDistrictInserted: false,
            isTalukaInserted: false,
            isCityInserted: false,
            isAreaInserted: false
        };

        connection = await req.cbsDb.promise().getConnection();
        await connection.beginTransaction();

        const [districtRows] = await connection.execute(
            `SELECT * FROM district_master WHERE REGIONID = '1' AND COUNTRYID = '356' AND STATEID = ? AND DISTRICTID = ?`,
            [data.STATEID, data.DISTRICTID]
        );
        const [talukaRows] = await connection.execute(
            `SELECT * FROM taluka_master WHERE REGIONID = '1' AND COUNTRYID = '356' AND STATEID = ? AND DISTRICTID = ? AND TALUKAID = ?`,
            [data.STATEID, data.DISTRICTID, data.TALUKAID]
        );
        const [cityRows] = await connection.execute(
            `SELECT * FROM city_master WHERE REGIONID = '1' AND COUNTRYID = '356' AND STATEID = ? AND DISTRICTID = ? AND TALUKAID = ? AND CITYID = ?`,
            [data.STATEID, data.DISTRICTID, data.TALUKAID, data.CITYID]
        );
        const [areaRows] = await connection.execute(
            `SELECT * FROM address_master WHERE REGIONID = '1' AND COUNTRYID = '356' AND STATEID = ? AND DISTRICTID = ? AND TALUKAID = ? AND CITYID = ? AND AREAID = ?`,
            [data.STATEID, data.DISTRICTID, data.TALUKAID, data.CITYID, data.AREAID]
        );

        if (districtRows.length === 0) {
            const [distInsert] = await connection.execute(
                `INSERT INTO district_master (COUNTRYID, REGIONID, STATEID, DISTRICTDESC, DISTRICTID) VALUES ('356', '1', ?, ?, ?)`,
                [data.STATEID, data.DISTRICTDESC, data.DISTRICTID]
            );
            insertStatus.isDistrictInserted = distInsert.affectedRows === 1;
        }

        if (talukaRows.length === 0) {
            const [talukaInsert] = await connection.execute(
                `INSERT INTO taluka_master (COUNTRYID, REGIONID, STATEID, DISTRICTID, TALUKADESC, TALUKAID) VALUES ('356', '1', ?, ?, ?, ?)`,
                [data.STATEID, data.DISTRICTID, data.TALUKADESC, data.TALUKAID]
            );
            insertStatus.isTalukaInserted = talukaInsert.affectedRows === 1;
        }

        if (cityRows.length === 0) {
            const [cityInsert] = await connection.execute(
                `INSERT INTO city_master (COUNTRYID, REGIONID, STATEID, DISTRICTID, TALUKAID, CITYDESC, CITYID) VALUES ('356', '1', ?, ?, ?, ?, ?)`,
                [data.STATEID, data.DISTRICTID, data.TALUKAID, data.CITYDESC, data.CITYID]
            );
            insertStatus.isCityInserted = cityInsert.affectedRows === 1;
        }

        if (areaRows.length === 0) {
            const [areaInsert] = await connection.execute(
                `INSERT INTO address_master (COUNTRYID, REGIONID, STATEID, DISTRICTID, TALUKAID, CITYID, AREADESC, AREAID) VALUES ('356', '1', ?, ?, ?, ?, ?, ?)`,
                [data.STATEID, data.DISTRICTID, data.TALUKAID, data.CITYID, data.AREADESC, data.AREAID]
            );
            insertStatus.isAreaInserted = areaInsert.affectedRows === 1;
        }

        await connection.commit();
        return res.send({
            code: 200,
            message: 'ok',
            data: insertStatus
        });
    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackErr) {
                console.error('❌ Address Master rollback error:', rollbackErr.message || rollbackErr);
            }
        }
        console.error('❌ Address Master create error:', error);
        return res.status(500).send({
            code: 500,
            error: 'Internal Server Error',
            message: error.message || 'Internal Server Error'
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
};
