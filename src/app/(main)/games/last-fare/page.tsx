import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/aws/auth-utils';
import LastFareClient from './LastFareClient';
import styles from './fare.module.css';

export const metadata = { title: 'Last Fare | ICT Dojo' };

export default async function LastFarePage() {
  const user = await getUserSession();
  if (!user) redirect('/login');
  const back = user.role === 'teacher' ? '/teacher' : user.role === 'parent' ? '/parent' : '/games';
  return (
    <div className={styles.page}>
      <Link href={back} className={styles.back}>
        ← Back to {user.role === 'student' ? 'games' : 'dashboard'}
      </Link>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>ICT DOJO AFTER HOURS / ARCADE PROTOTYPE</p>
          <h1>
            LAST <span>FARE</span>
            <sup>09</sup>
          </h1>
        </div>
        <p>
          TYPE FAST.
          <br />
          DIE LATER.
        </p>
      </header>
      <LastFareClient />
      <footer className={styles.footer}>
        Original fictional arcade game. No Mortal Kombat, Midway, or Crazy Taxi assets. Local-only
        results, no XP or student records. <a href="/last-fare/CREDITS.md">Asset credits</a>
      </footer>
    </div>
  );
}
