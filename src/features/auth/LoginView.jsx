import React, { useState } from 'react';
import { LogIn, UserPlus, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import { AmalLinkMark } from '../../components/AmalLinkLogo';

const FIELD_CLASS =
  'w-full min-h-[44px] rounded-lg border bg-white px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-500 transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy';

export default function LoginView({ onSubmit, onSignup, error, notice, isSubmitting }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  const isSignup = mode === 'signup';

  function update(field, value) {
    if (field === 'email') setEmail(value);
    if (field === 'name') setName(value);
    if (field === 'password') setPassword(value);
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const found = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      found.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      found.email = 'Enter a valid email address.';
    }
    if (isSignup && !name.trim()) {
      found.name = 'Enter your name.';
    }
    if (!password) {
      found.password = 'Enter your password.';
    } else if (isSignup && password.length < 8) {
      found.password = 'Use a password of at least 8 characters.';
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    if (isSignup) {
      onSignup({ email: trimmedEmail, name: name.trim(), password });
    } else {
      onSubmit({ email: trimmedEmail, password });
    }
  }

  function fieldError(name) {
    if (!errors[name]) return null;
    return (
      <p id={`login-${name}-error`} role="alert" className="mt-1 text-xs font-medium text-[#9F1239]">
        {errors[name]}
      </p>
    );
  }

  function inputClass(name) {
    return errors[name]
      ? `${FIELD_CLASS} border-[#DC2626] focus-visible:outline-[#DC2626]`
      : `${FIELD_CLASS} border-gray-300`;
  }

  const describedBy = (name) => (errors[name] ? `login-${name}-error` : undefined);

  return (
    <div className="min-h-[100dvh] bg-amal-sand flex items-center justify-center px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <main className="w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-2">
          <AmalLinkMark className="w-11 h-11" />
          <p className="font-display text-3xl font-semibold tracking-tight">
            <span className="text-amal-burgundy">Amal</span>
            <span className="text-amal-green">Link</span>
          </p>
        </div>
        <p className="text-[11px] leading-snug text-gray-600 font-medium max-w-[230px] mb-6">
          PIC admin console in collaboration with Muslim Volunteer Malaysia (MVM)
        </p>

        <section className="bg-amal-cream border border-[#E7DACD] rounded-2xl p-5 sm:p-6 shadow-card">
          <h1 className="font-display text-xl font-semibold text-gray-900 leading-tight">
            {isSignup ? 'Request PIC access' : 'Sign in to the admin console'}
          </h1>
          <p className="text-[11px] text-gray-600 mt-1 mb-5">
            {isSignup
              ? 'Create an account, then a coordinator activates it before you can sign in.'
              : 'Use the email and password given to you by the coordinator.'}
          </p>

          {notice ? (
            <p
              role="status"
              className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900"
            >
              {notice}
            </p>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-amal-burgundy/25 bg-amal-burgundyLight px-3 py-2 text-xs font-medium text-amal-burgundy"
            >
              {error}
            </p>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            {isSignup ? (
              <div>
                <label htmlFor="login-name" className="block text-sm font-semibold text-gray-800 mb-1.5">
                  Your name
                </label>
                <input
                  id="login-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(e) => update('name', e.target.value)}
                  maxLength={80}
                  autoComplete="name"
                  aria-invalid={errors.name ? 'true' : 'false'}
                  aria-describedby={describedBy('name')}
                  className={inputClass('name')}
                  placeholder="Your full name"
                />
                {fieldError('name')}
              </div>
            ) : null}

            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-gray-800 mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => update('email', e.target.value)}
                autoComplete="email"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={describedBy('email')}
                className={inputClass('email')}
                placeholder="pic@example.com"
              />
              {fieldError('email')}
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-gray-800 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => update('password', e.target.value)}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={describedBy('password')}
                  className={`${inputClass('password')} pr-12`}
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-11 h-11 min-h-[44px] min-w-[44px] rounded-md text-gray-500 hover:text-amal-burgundy focus:outline-none focus-visible:outline-2 focus-visible:outline-amal-burgundy transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldError('password')}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 min-h-[44px] rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark disabled:bg-[#C9A0AC] disabled:cursor-not-allowed text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {isSignup ? (
                <UserPlus className="w-4 h-4" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isSubmitting ? 'Working...' : isSignup ? 'Create account' : 'Sign in'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setMode(isSignup ? 'login' : 'signup');
              setErrors({});
            }}
            className="mt-3 w-full min-h-[44px] px-3 py-2.5 text-center text-sm font-semibold text-amal-burgundy hover:underline"
          >
            {isSignup ? 'Already have an account? Sign in' : 'Need an account? Request access'}
          </button>
        </section>

        <p className="mt-4 flex items-start gap-1.5 text-[11px] text-gray-600 leading-relaxed">
          <ShieldCheck className="w-3.5 h-3.5 text-amal-green shrink-0 mt-0.5" aria-hidden="true" />
          <span>Access is limited to PIC accounts. New accounts start inactive until a coordinator approves them.</span>
        </p>
      </main>
    </div>
  );
}
