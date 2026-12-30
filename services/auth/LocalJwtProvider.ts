import { _verifyToken as verifyToken } from '../../util/_token';

import { type IAuthProvider, type TVerifyResult } from './AuthProvider';

export const localJwtProvider: IAuthProvider = {
    verifyAccessToken: (token: string): Promise<TVerifyResult> => Promise.resolve(verifyToken(token)),
};
