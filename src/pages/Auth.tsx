import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/client';
import { startSession } from '../api/session';
import { Activity, Loader2 } from 'lucide-react';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';

export const Auth = () => {
    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const navigate = useNavigate();
    const [forgot, setForgot] = useState(false);
    const [sent, setSent] = useState(false);

    const requestReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await authApi.forgotPassword(email);
            setSent(true);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
            setError(err.response?.data?.error || 'Could not send the email. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    if (forgot) {
        return (
            <div className="flex min-h-screen items-center justify-center px-4 py-10">
                <div className="card w-full max-w-sm space-y-4 !p-8">
                    <h1 className="page-title">Reset password</h1>
                    {error && <div role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</div>}
                    {sent ? <p className="text-sm">If that address has an account, a link is on its way. It expires in 30 minutes. Check spam too.</p> : (
                        <form onSubmit={requestReset} className="space-y-4">
                            <label className="block text-sm font-medium">
                                Email
                                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-1 block w-full" />
                            </label>
                            <button type="submit" disabled={loading} className="btn btn-primary w-full">Email me a link</button>
                        </form>
                    )}
                    <button onClick={() => { setForgot(false); setSent(false); setError(null); }} className="w-full text-sm font-medium text-accent">Back to sign in</button>
                </div>
            </div>
        );
    }

    const handleGoogleSuccess = async (response: CredentialResponse) => {
        setLoading(true);
        setError(null);
        try {
            const data = { token: response.credential, provider: 'Google' };
            const apiRes = await authApi.login(data);
            if (apiRes.data.isSuccess) {
                startSession(apiRes.data.token);
                navigate('/dashboard');
            } else {
                setError(apiRes.data.errorMessage || 'Google Auth failed.');
            }
        } catch (err: any) {
            setError(err.response?.data?.error || 'Authentication failed.');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const data = { email, password, provider: 'EmailPassword' };
            const response = isLogin 
                ? await authApi.login(data)
                : await authApi.register(data);

            if (response.data.isSuccess) {
                startSession(response.data.token);
                navigate('/dashboard');
            }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        } catch (err: any) {
            setError(err.response?.data?.error || 'Authentication failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen items-center justify-center px-4 py-10">
            <div className="card w-full max-w-sm !p-8">
                <p className="flex items-center gap-2 font-semibold"><Activity className="h-5 w-5 text-accent" />Kaizen</p>
                <h1 className="page-title mt-6">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
                <p className="mt-1 text-sm text-muted">Small steps, every day.</p>

                <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
                    {error && <div role="alert" className="rounded-xl border border-danger px-3 py-2 text-sm text-danger">{error}</div>}
                    <label className="block text-sm font-medium">
                        Email
                        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-1 block w-full" />
                    </label>
                    <label className="block text-sm font-medium">
                        Password
                        <input type="password" required autoComplete={isLogin ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1 block w-full" />
                    </label>
                    {isLogin && <button type="button" onClick={() => { setForgot(true); setError(null); }} className="text-sm font-medium text-accent">Forgot password?</button>}
                    <button type="submit" disabled={loading} className="btn btn-primary w-full">
                        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : isLogin ? 'Sign in' : 'Create account'}
                    </button>
                </form>

                <p className="eyebrow my-5 text-center">or</p>
                <div className="flex justify-center">
                    <GoogleLogin onSuccess={handleGoogleSuccess} onError={() => setError('Google Login Failed')} useOneTap theme="outline" shape="pill" />
                </div>
                <button onClick={() => setIsLogin(!isLogin)} className="mt-6 w-full text-sm font-medium text-accent">
                    {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
                </button>
            </div>
        </div>
    );
};
