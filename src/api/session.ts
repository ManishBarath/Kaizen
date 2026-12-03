const TOKEN_KEY = 'TOKEN';

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export const startSession = (token: string) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem('USER_ID');
};

export const endSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('USER_ID');
};
