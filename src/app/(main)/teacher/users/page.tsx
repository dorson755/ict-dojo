import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import { listManagedUsers } from '@/lib/aws/cognito-admin';
import UsersManagerClient from './UsersManagerClient';
import styles from './users.module.css';

export default async function TeacherUsersPage() {
  const user = await getUserSession();
  if (!user) redirect('/login');
  if (user.role !== 'teacher' && user.role !== 'admin') redirect('/dashboard');

  const users = await listManagedUsers();

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Admin &amp; Teacher Panel</p>
          <h1 className={styles.title}>User Accounts &amp; Password Reset</h1>
          <p className={styles.subtitle}>
            Create student accounts without email verification, or immediately set a new permanent
            password for any student who forgot their login credentials.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link className="btn btn-secondary" href="/teacher/exams">
            Exam Grading
          </Link>
          <Link className="btn btn-secondary" href="/teacher">
            &larr; Teacher Dashboard
          </Link>
        </div>
      </header>

      <UsersManagerClient initialUsers={users} />
    </main>
  );
}
