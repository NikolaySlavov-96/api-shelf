import { cacheKeys } from '../constants';
import { type Request } from '../Types/expressType';

import { _pageParser, _searchParser, _statusParser } from './_queryParsers';
import { _getUserId as getUserId } from './getUserId';

type TCacheRequest = Pick<Request, 'body' | 'params' | 'query' | 'user'>;

const _buildCacheKey = (key: string, req: TCacheRequest): string => {
    let customKey = key;

    if (key === cacheKeys.PRODUCT_ID) {
        customKey += req.params.id;
    }
    if (key === cacheKeys.PRODUCT_STATUS_ID) {
        const productId = req.params.id || req.params.productId || req.body.productId;
        customKey += `${productId}-${getUserId(req)}`;
    }
    if (key === cacheKeys.ALL_PRODUCTS) {
        const { limit, offset } = _pageParser(req?.query);
        const { searchContent } = _searchParser(req?.query);
        const { statusId } = _statusParser(req?.query);

        customKey += `${limit}-${offset}-${searchContent}-${statusId}-${getUserId(req)}`;
    }

    return customKey;
};

export default _buildCacheKey;
