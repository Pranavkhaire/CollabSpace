// Public tour. The illustration contains example project content only.
import { Logo } from "./ui";
const features = [
  [
    "#",
    "Team chat",
    "Keep decisions in channels. Reply, react and share work in context.",
  ],
  [
    "☷",
    "Documents",
    "Write together with live selections, rich text and saved versions.",
  ],
  ["✎", "Whiteboards", "Map a flow, add a sticky note and export the result."],
  [
    "</>",
    "Code rooms",
    "Pair on a single file with live cursors and five languages.",
  ],
];
export default function Landing({ auth }: { auth: (s: string) => void }) {
  const start = () => auth("Get started");
  return (
    <div className="landing">
      <nav className="row">
        <Logo />
        <div className="row links">
          <a href="#features">Features</a>
          <a href="#tour">How it works</a>
        </div>
        <div className="row">
          <button onClick={() => auth("Sign in")}>Sign in</button>
          <button className="primary" onClick={start}>
            Get started <span>→</span>
          </button>
        </div>
      </nav>
      <main className="hero">
        <div className="eyebrow">
          <i /> Real-time collaboration
        </div>
        <h1>
          Great work happens
          <br />
          <em>together.</em>
        </h1>
        <p>
          Bring your team’s chats, docs, whiteboards, and code into
          <br className="wide" /> one beautifully connected workspace.
        </p>
        <div className="row ctas">
          <button className="primary" onClick={start}>
            Get started for free　→
          </button>
          <a className="btn" href="#tour">
            How it works　↓
          </a>
        </div>
        <svg
          className="plane"
          viewBox="0 0 240 180"
          fill="none"
          stroke="#8561eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path
            d="M2 175Q112 176 85 125C67 99 33 135 79 141Q123 148 151 75"
            strokeDasharray="6 8"
          />
          <path fill="#d5c5ff" d="M115 40L221 6L169 100L154 59Z" />
          <path fill="#f6f1ff" d="M154 59L221 6L143 53L135 88Z" />
          <path d="M135 88L160 75" />
        </svg>
        <svg
          className="spark"
          viewBox="0 0 130 140"
          stroke="#eea52a"
          strokeWidth="3"
          fill="#ffdd79"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M50 35 Q52 81 12 90 Q56 87 63 132 Q59 84 103 74 Q61 79 50 35Z" />
          <path d="M99 4 Q99 30 78 33 Q101 32 106 55 Q104 30 125 26 Q102 28 99 4Z" />
        </svg>
        <section className="preview" aria-label="Example workspace preview">
          <div className="mock">
            <aside>
              <strong>
                <span className="tile">S</span> Studio North　⌄
              </strong>
              <p>⌕　Search</p>
              <p>⌂　Overview</p>
              <small>CHANNELS　　 ＋</small>
              <p>＃　general</p>
              <p>＃　design</p>
              <small>DOCUMENTS　 ＋</small>
              <p className="active">▤　Project kickoff</p>
              <p>▤　Meeting notes</p>
            </aside>
            <article>
              <div className="row bar">
                ▤　 Documents　 /　 <b>Project kickoff</b>
                <div className="grow" />
                <span className="live">●　Live</span>
                <span className="share">Share　→</span>•••
              </div>
              <div className="paper">
                <div className="rocket">🚀</div>
                <h2>Project kickoff</h2>
                <p>
                  Let’s align on the vision, goals, and <mark>next steps</mark>{" "}
                  for our launch.
                </p>
                <hr />
                <h3>Goals for this sprint</h3>
                <p>☑　Define the project scope</p>
                <p>☐　Build the first prototype</p>
              </div>
            </article>
          </div>
          <div className="pointer violet">You</div>
          <div className="pointer green">Designer</div>
          <div className="note">
            One team.
            <br />
            One space.
            <svg viewBox="0 0 140 16">
              <path
                d="M4 12Q64 -2 136 7"
                fill="none"
                stroke="#e8a827"
                strokeWidth="3"
              />
            </svg>
          </div>
        </section>
      </main>
      <section id="features">
        <h2>One workspace. Endless collaboration.</h2>
        <div className="gridCards">
          {features.map(([i, t, p]) => (
            <article key={t}>
              <b className="tile">{i}</b>
              <h3>{t}</h3>
              <p>{p}</p>
            </article>
          ))}
        </div>
      </section>
      <section id="tour">
        <h2>How it works</h2>
        <p>
          1　Create a workspace.　 2　Invite your team.　 3　Start a
          conversation.
        </p>
        <p>
          Open the same document, board or code room to see edits as they
          happen.
        </p>
        <button className="primary" onClick={start}>
          Create your account →
        </button>
      </section>
      <footer className="row">
        <Logo />
        <div className="grow" />
        <a href="#features">Features</a>
        <button onClick={() => auth("Sign in")}>Sign in</button>
      </footer>
    </div>
  );
}
