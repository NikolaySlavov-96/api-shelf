import { type NextFunction, type Request, type Response } from '../Types/expressType';

export const parseAllowedOrigins = (env: NodeJS.ProcessEnv): string[] => {
    const raw = env.CORS_ORIGIN ?? env.WEB_URI ?? '';
    return raw
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);
};

export const allowedOrigins = parseAllowedOrigins(process.env);

export default () => {
    return (req: Request, res: Response, next: NextFunction) => {
        const requestOrigin = req.headers.origin;
        if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
            res.setHeader('Access-Control-Allow-Origin', requestOrigin);
            res.setHeader('Vary', 'Origin');
            res.setHeader('Access-Control-Allow-Credentials', 'true');
        }
        res.setHeader('Access-Control-Allow-Methods', 'HEAD, OPTIONS, GET, POST, PUT, PATCH, DELETE');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

        if (req.method === 'OPTIONS') {
            res.sendStatus(204);
            return;
        }

        next();
    };
};
