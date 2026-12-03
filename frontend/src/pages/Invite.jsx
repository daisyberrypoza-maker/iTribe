import { useParams, Link } from 'react-router-dom';
import './Invite.css';

// Public invite landing page (no login needed): shows who invited the visitor and how to join.
export default function Invite() {
  const { username = '' } = useParams();
  const inviter = decodeURIComponent(username).replace(/^@/, '');
  return (
    <main className="inv-landing">
      <div className="inv-landing-card">
        <h1>{inviter ? `@${inviter} invited you to iTribe` : 'You are invited to iTribe'}</h1>
        <p>Join to see their posts and stories, and to share your own.</p>
        <Link to="/login" className="inv-landing-join">Join iTribe</Link>
        <Link to="/login" className="inv-landing-login">I already have an account</Link>
      </div>
    </main>
  );
}
