import React, { useRef, useEffect } from 'react';

interface SidebarProps {
  history: string[];
  gameId: string;
  role: string | null;
}

const Sidebar: React.FC<SidebarProps> = ({ history, gameId, role }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  const copyLink = (targetRole: 'white' | 'black' | 'spectator') => {
    const baseUrl = window.location.origin + '/#' + gameId;
    const url = targetRole === 'spectator' ? baseUrl : `${baseUrl}?role=${targetRole}`;
    navigator.clipboard.writeText(url);
    alert(`${targetRole.charAt(0).toUpperCase() + targetRole.slice(1)} link copied!`);
  };

  const rows = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({
      num: Math.floor(i / 2) + 1,
      w: history[i],
      b: history[i + 1] || ''
    });
  }

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        {role ? `Playing as ${role}` : 'Spectating'}
      </div>
      
      <div className="move-list" ref={scrollRef}>
        {rows.map((row, idx) => (
          <div key={idx} className="move-row">
            <span className="move-number">{row.num}.</span>
            <span className="move-white">{row.w}</span>
            <span className="move-black">{row.b}</span>
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <button onClick={() => copyLink(role === 'white' ? 'black' : 'white')}>
          Copy Opponent Link
        </button>
        <button className="secondary" onClick={() => copyLink('spectator')}>
          Copy Spectator Link
        </button>
      </div>
    </div>
  );
};

export default Sidebar;