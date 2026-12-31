import { type Request } from '../Types/expressType';

type TAuthRequest = Pick<Request, 'user'>;

// Single accessor for the authenticated identity key.
// Everything downstream treats it as an opaque value, so when identity moves to
// a provider (numeric id -> string `sub`) only the token mapping changes here.
export const _getUserId = (req: TAuthRequest) => req?.user?._id;

// Normalized auth context derived purely from the verified token claims.
// No DB hit: authorization decisions read what the auth layer already vouched for.
export const _getAuthContext = (req: TAuthRequest) => {
    const user = req?.user;
    if (!user) {
        return null;
    }

    return {
        id: _getUserId(req),
        email: user.email,
        isVerify: !!user.isVerify,
        role: user.role,
    };
};
