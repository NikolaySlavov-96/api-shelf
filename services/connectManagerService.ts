import { generateDateForDB } from '../Helpers';
import { repositories } from '../repositories';

export const registerNewVisitor = (socketId: string, userId: number | null) => {
    const currentTime = generateDateForDB();
    return repositories.session.create({
        connectId: socketId,
        connectedAt: currentTime,
        userId,
    });
};

export const setUserInactive = async (connectId: string) => {
    const currentTime = generateDateForDB();
    await repositories.session.updateByConnectId(connectId, { disconnectedAt: currentTime });
};
