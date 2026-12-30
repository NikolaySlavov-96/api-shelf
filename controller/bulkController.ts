import * as bulkService from '../services/bulkService';

export const createBulk = async (req, res, next) => {
    try {
        const resultIds = [];
        const { body } = req;
        if (body?.products?.length >= 1) {
            const result = await bulkService.createBulkProducts(req.body);
            resultIds.push(...result);
        }

        res.status(200).json(resultIds);
    } catch (err) {
        next(err);
    }
};
