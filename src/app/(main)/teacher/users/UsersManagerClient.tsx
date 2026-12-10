'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ManagedUserSummary } from '@/lib/aws/cognito-admin';
import { adminCreateUser, adminResetUserPassword } from './actions';
import styles from './users.module.css';

const WORDS = ['coral', 'tiger', 'mango', 'ocean', 'mango', 'spark', 'cedar', 'pearl'];

function generateEasyPassword(): string {
  const word = WORDS[Math.floor(Math.random() * WORDS.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word}${num}`;
}

function requestFailureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.trim() : '';
  if (/expired|sign in/i.test(message)) return message;
  return `The request did not reach the server${message ? ` (${message})` : ''}. Your login may have expired: sign in again, then retry.`;
}

export default function UsersManagerClient({
  initialUsers,
}: {
  initialUsers: ManagedUserSummary[];
}) {
  const router = useRouter();
  const [users, setUsers] = useState(initialUsers);

  // Create form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showCreatePwd, setShowCreatePwd] = useState(true);
  const [role, setRole] = useState<'student' | 'teacher' | 'parent'>('student');
  const [gradeLevel, setGradeLevel] = useState('7');
  const [creating, setCreating] = useState(false);
  const [createNotice, setCreateNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Search & inline reset state
  const [search, setSearch] = useState('');
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [resetPwd, setResetPwd] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateNotice(null);

    const parsedGrade = role === 'student' && gradeLevel ? Number(gradeLevel) : undefined;
    let res: Awaited<ReturnType<typeof adminCreateUser>>;
    try {
      res = await adminCreateUser({
        name,
        email,
        password,
        role,
        gradeLevel: parsedGrade,
      });
    } catch (error) {
      setCreating(false);
      setCreateNotice({ type: 'err', text: requestFailureMessage(error) });
      return;
    }

    setCreating(false);
    if (!res.ok) {
      setCreateNotice({ type: 'err', text: res.error });
      return;
    }

    setUsers((prev) => [...prev, res.user].sort((a, b) => a.name.localeCompare(b.name)));
    setCreateNotice({
      type: 'ok',
      text: `Created ${res.user.name} — Login: ${res.user.email} | Password: ${password.trim()}`,
    });
    setName('');
    setEmail('');
    setPassword('');
    router.refresh();
  }

  async function handleResetPassword(user: ManagedUserSummary) {
    setResetting(true);
    setResetNotice(null);
    let res: Awaited<ReturnType<typeof adminResetUserPassword>>;
    try {
      res = await adminResetUserPassword({
        username: user.username,
        password: resetPwd,
        status: user.status,
      });
    } catch (error) {
      setResetting(false);
      setResetNotice({ type: 'err', text: requestFailureMessage(error) });
      return;
    }
    setResetting(false);
    if (!res.ok) {
      setResetNotice({ type: 'err', text: res.error });
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.username === user.username ? { ...u, status: 'CONFIRMED' } : u)),
    );
    setResetNotice({
      type: 'ok',
      text: `Password updated for ${user.name} (${user.email}) — New password: ${resetPwd.trim()}`,
    });
    setEditingUsername(null);
    setResetPwd('');
    router.refresh();
  }

  const query = search.trim().toLowerCase();
  const filtered = query
    ? users.filter(
        (u) =>
          u.name.toLowerCase().includes(query) ||
          u.email.toLowerCase().includes(query) ||
          u.role.toLowerCase().includes(query),
      )
    : users;

  return (
    <>
      <section className={styles.panel} aria-labelledby="create-user-heading">
        <h2 id="create-user-heading" className={styles.panelTitle}>
          Create New User Account
        </h2>
        <form onSubmit={handleCreate}>
          <div className={styles.formGrid}>
            <div>
              <label className={styles.label} htmlFor="new-user-name">
                Full Name
              </label>
              <input
                id="new-user-name"
                type="text"
                className={styles.input}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Maya Knowles"
                required
              />
            </div>

            <div>
              <label className={styles.label} htmlFor="new-user-email">
                Email / Login ID
              </label>
              <input
                id="new-user-email"
                type="email"
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. maya.knowles@school.edu"
                required
              />
            </div>

            <div>
              <label className={styles.label} htmlFor="new-user-password">
                Password (min 8 characters)
              </label>
              <div className={styles.passwordWrap}>
                <input
                  id="new-user-password"
                  type={showCreatePwd ? 'text' : 'password'}
                  className={styles.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 chars"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreatePwd((v) => !v)}
                >
                  {showCreatePwd ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label className={styles.label} htmlFor="new-user-role">
                Role
              </label>
              <select
                id="new-user-role"
                className={styles.input}
                value={role}
                onChange={(e) => setRole(e.target.value as 'student' | 'teacher' | 'parent')}
              >
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="parent">Parent</option>
              </select>
            </div>

            {role === 'student' && (
              <div>
                <label className={styles.label} htmlFor="new-user-grade">
                  Grade Level
                </label>
                <select
                  id="new-user-grade"
                  className={styles.input}
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                >
                  {[5, 6, 7, 8, 9, 10, 11, 12].map((g) => (
                    <option key={g} value={g}>
                      Grade {g}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className={styles.formActions}>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Creating Account...' : 'Create User'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setPassword(generateEasyPassword());
                setShowCreatePwd(true);
              }}
            >
              Generate Easy Password
            </button>
          </div>

          {createNotice && (
            <div className={createNotice.type === 'ok' ? styles.noticeOk : styles.noticeErr}>
              {createNotice.text}
            </div>
          )}
        </form>
      </section>

      <section className={styles.panel} aria-labelledby="manage-users-heading">
        <div className={styles.rosterBar}>
          <div>
            <h2 id="manage-users-heading" className={styles.panelTitle} style={{ marginBottom: 0 }}>
              Existing Users ({filtered.length})
            </h2>
          </div>
          <input
            type="search"
            className={`${styles.input} ${styles.searchInput}`}
            aria-label="Search users by name or email"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {resetNotice && (
          <div
            className={resetNotice.type === 'ok' ? styles.noticeOk : styles.noticeErr}
            style={{ marginBottom: '1rem', marginTop: 0 }}
          >
            {resetNotice.text}
          </div>
        )}

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Login Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Password Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const isEditing = editingUsername === u.username;
                return (
                  <tr key={u.username}>
                    <td>
                      <strong>{u.name}</strong>
                    </td>
                    <td>{u.email || u.username}</td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          u.role === 'student' ? styles.badgeStudent : ''
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`${styles.badge} ${
                          u.status === 'CONFIRMED' ? styles.badgeConfirmed : styles.badgeWarn
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td>
                      {isEditing ? (
                        <div className={styles.inlineReset}>
                          <input
                            type="text"
                            className={styles.input}
                            style={{ width: '170px' }}
                            aria-label={`New password for ${u.name}`}
                            placeholder="New password (8+)"
                            value={resetPwd}
                            onChange={(e) => setResetPwd(e.target.value)}
                            autoFocus
                          />
                          <button
                            type="button"
                            className="btn btn-primary"
                            disabled={resetting}
                            onClick={() => void handleResetPassword(u)}
                          >
                            {resetting ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={resetting}
                            onClick={() => {
                              setEditingUsername(null);
                              setResetPwd('');
                            }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setEditingUsername(u.username);
                            setResetPwd(generateEasyPassword());
                            setResetNotice(null);
                          }}
                        >
                          Set Password
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
