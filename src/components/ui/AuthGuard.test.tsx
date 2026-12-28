/**
 * AuthGuard component tests.
 *
 * Uses react-dom/client + MemoryRouter directly (no @testing-library/react
 * needed), mocking useAuth to control auth state.
 */
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

// ---------------------------------------------------------------------------
// Mock AuthContext — must come before importing anything that uses it
// ---------------------------------------------------------------------------
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '../../contexts/AuthContext';
import { AuthGuard } from './AuthGuard';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function ProtectedPage() {
  return <div data-testid="protected">Protected Content</div>;
}

function AuthPage() {
  return <div data-testid="auth-page">Sign In</div>;
}

/** Render AuthGuard inside a MemoryRouter and return the container. */
async function renderGuard(initialPath = '/') {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route element={<AuthGuard />}>
            <Route path="/" element={<ProtectedPage />} />
          </Route>
          <Route path="/auth" element={<AuthPage />} />
        </Routes>
      </MemoryRouter>,
    );
  });

  return {
    container,
    cleanup: () =>
      act(async () => {
        root.unmount();
        document.body.removeChild(container);
      }),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('AuthGuard — local-only mode (Supabase not configured)', () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      configured: false,
      signOut: vi.fn(),
      recovering: false,
      finishRecovery: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the protected outlet when Supabase is not configured', async () => {
    const { container, cleanup } = await renderGuard('/');
    expect(container.querySelector('[data-testid="protected"]')).not.toBeNull();
    await cleanup();
  });

  it('does not redirect to /auth when Supabase is not configured', async () => {
    const { container, cleanup } = await renderGuard('/');
    expect(container.querySelector('[data-testid="auth-page"]')).toBeNull();
    await cleanup();
  });
});

describe('AuthGuard — Supabase configured, user signed out', () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: false,
      configured: true,
      signOut: vi.fn(),
      recovering: false,
      finishRecovery: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects to /auth when user is signed out', async () => {
    const { container, cleanup } = await renderGuard('/');
    expect(container.querySelector('[data-testid="auth-page"]')).not.toBeNull();
    await cleanup();
  });

  it('does not render the protected outlet when signed out', async () => {
    const { container, cleanup } = await renderGuard('/');
    expect(container.querySelector('[data-testid="protected"]')).toBeNull();
    await cleanup();
  });
});

describe('AuthGuard — Supabase configured, loading', () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({
      user: null,
      loading: true,
      configured: true,
      signOut: vi.fn(),
      recovering: false,
      finishRecovery: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a loading spinner while auth is resolving', async () => {
    const { container, cleanup } = await renderGuard('/');
    // The spinner uses lucide-react Loader2, rendered as an SVG inside the
    // loading wrapper. Neither the protected page nor the auth page should appear.
    expect(container.querySelector('[data-testid="protected"]')).toBeNull();
    expect(container.querySelector('[data-testid="auth-page"]')).toBeNull();
    // Some DOM output should be present (the spinner container).
    expect(container.innerHTML.length).toBeGreaterThan(0);
    await cleanup();
  });
});

describe('AuthGuard — Supabase configured, user signed in', () => {
  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue({
      // Minimal User shape — only the fields AuthGuard cares about (truthy check).
      user: { id: 'user-1', email: 'user@example.com' } as ReturnType<typeof useAuth>['user'],
      loading: false,
      configured: true,
      signOut: vi.fn(),
      recovering: false,
      finishRecovery: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the protected outlet when user is signed in', async () => {
    const { container, cleanup } = await renderGuard('/');
    expect(container.querySelector('[data-testid="protected"]')).not.toBeNull();
    await cleanup();
  });

  it('does not redirect to /auth when user is signed in', async () => {
    const { container, cleanup } = await renderGuard('/');
    expect(container.querySelector('[data-testid="auth-page"]')).toBeNull();
    await cleanup();
  });
});
