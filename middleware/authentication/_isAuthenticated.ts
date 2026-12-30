import { type EUserRole, MESSAGES, RESPONSE_STATUS_CODE } from '../../constants';
import { _getAuthContext as getAuthContext } from '../../Helpers/getUserId';
import { type NextFunction, type Request, type Response } from '../../Types/expressType';
import updateMessage from '../../util/_updateMessage';

const _isAuthenticated = () => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req?.authenticated) {
            res.status(400).json(updateMessage(MESSAGES.PLEASE_LOGIN).user);
            return;
        }
        next();
    };
};

export const requireVerified = (requiredRole?: EUserRole) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const auth = getAuthContext(req);
        if (!auth?.isVerify) {
            res.status(RESPONSE_STATUS_CODE.FORBIDDEN).json(updateMessage(MESSAGES.ACCOUNT_IS_NOT_VERIFY).user);
            return;
        }
        if (requiredRole && auth.role !== requiredRole) {
            res.status(RESPONSE_STATUS_CODE.FORBIDDEN).json(updateMessage(MESSAGES.PERMISSION).user);
            return;
        }
        next();
    };
};

export default _isAuthenticated;
