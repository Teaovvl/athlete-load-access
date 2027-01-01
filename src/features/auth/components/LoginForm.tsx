import { useState, type FormEvent } from 'react';

/** Demo accounts of the mock backend, one per role. */
const DEMO_ACCOUNTS = [
  { role: 'Administrator', email: 'admin@team.io', password: 'admin123' },
  { role: 'Manager (head coach)', email: 'coach@team.io', password: 'coach123' },
  { role: 'Regular user (athlete)', email: 'athlete@team.io', password: 'athlete123' },
];

interface LoginFormProps {
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (email: string, password: string) => void;
}

/** Presenter: renders the form, knows nothing about Redux or the API. */
export function LoginForm({ isSubmitting, error, onSubmit }: LoginFormProps) {
  const [email, setEmail] = useState('coach@team.io');
  const [password, setPassword] = useState('coach123');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(email, password);
  };

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Email</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="field">
        <span>Password</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </button>
      <div className="demo-accounts">
        <span className="hint">Demo accounts (click to sign in):</span>
        {DEMO_ACCOUNTS.map((account) => (
          <button
            key={account.email}
            type="button"
            className="demo-accounts__item"
            disabled={isSubmitting}
            onClick={() => {
              setEmail(account.email);
              setPassword(account.password);
              onSubmit(account.email, account.password);
            }}
          >
            <strong>{account.role}</strong>
            <span>
              {account.email} / {account.password}
            </span>
          </button>
        ))}
      </div>
    </form>
  );
}
