import { useNavigate, useParams } from 'react-router-dom';
import { savePendingInvite, inviteMessage } from '../lib/invites.js';
import './Invite.css';

// Public invite landing page (no login needed). Accepting signs the visitor in and follows the inviter.
export default function Invite() {
  const navigate = useNavigate();
  const { username = '' } = useParams();
  const inviter = decodeURIComponent(username).replace(/^@/, '');
  const link = `${window.location.origin}/invite/${encodeURIComponent(inviter)}`;

  function accept() {
    if (inviter) savePendingInvite(inviter);
    navigate('/login');
  }

  return (
    <main className="inv-landing">
      <div className="inv-landing-card">
        <h1>{inviter ? `@${inviter} wants you on iTribe` : 'You are invited to iTribe'}</h1>
        {inviter && <p className="inv-landing-message">{inviteMessage(link)}</p>}
        <p>Accept to join iTribe and follow @{inviter || 'them'}.</p>
        <button type="button" className="inv-landing-join" onClick={accept}>Accept</button>
        <button type="button" className="inv-landing-login" onClick={() => navigate('/login')}>I already have an account</button>
      </div>
    </main>
  );
}
