// Public tour. The illustration contains example project content only.
import { useState } from "react";
import { Icon, Logo } from "./ui";
const features = [
  [
    "Chat",
    "Team chat",
    "Keep decisions in channels. Reply, react and share work in context.",
  ],
  [
    "Document",
    "Documents",
    "Write together with live selections, rich text and saved versions.",
  ],
  [
    "Board",
    "Whiteboards",
    "Map a flow, add a sticky note and export the result.",
  ],
  [
    "Code",
    "Code rooms",
    "Pair on a single file with live cursors and five languages.",
  ],
];
const tools = ["Board", "Document", "Chat", "Code"];
function Waves() {
  return (
    <svg
      className="waves"
      viewBox="0 0 1440 740"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wave">
          <stop stopColor="#7c60ff" />
          <stop offset=".48" stopColor="#aa75ff" />
          <stop offset="1" stopColor="#56dbff" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#wave)" strokeWidth=".8">
        {Array.from({ length: 38 }, (_, i) => (
          <path
            key={i}
            d={`M-40 ${560 + i * 5} C 480 ${880 - i * 4} 760 ${490 + i * 12} 1100 ${300 + i * 4} S1400 ${210 - i * 8} 1540 ${60 + i * 3}`}
          />
        ))}
      </g>
    </svg>
  );
}
export default function Landing({ auth }: { auth: (s: string) => void }) {
  const [view, setView] = useState("Board");
  const start = () => auth("Get started");
  return (
    <div className="landing">
      <div className="mast">
        <Waves />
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
        <main className="intro">
          <div className="pitch">
            <div className="signal">
              <i /> Real-time collaboration
            </div>
            <h1>
              One space
              <br />
              to work
              <br />
              <em>together.</em>
            </h1>
            <p>
              Chat, write, sketch and code with your team. Keep every idea and
              decision in the same workspace.
            </p>
            <div className="row">
              <button className="primary" onClick={start}>
                Get started for free <Icon name="Arrow" />
              </button>
              <a href="#tour" className="btn">
                How it works
              </a>
            </div>
          </div>
          <section
            id="preview"
            className="demo"
            aria-label="Interactive workspace preview"
          >
            <div className="row demoTop">
              <Icon name="Overview" />
              <b>Studio North</b>
              <span className="crumb">/　Trailhead</span>
              <span className="grow" />{" "}
              <span className="people">
                <b>J</b>
                <b>M</b>
                <b>A</b>
              </span>
            </div>
            <div className="modes">
              <span
                className="slider"
                aria-hidden="true"
                style={{
                  transform: "translateX(" + tools.indexOf(view) * 100 + "%)",
                }}
              />
              {tools.map((v, i) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                >
                  <Icon name={v} />
                  {["Board", "Docs", "Chat", "Code"][i]}
                </button>
              ))}
            </div>
            <div className="scene" key={view}>
              {view === "Board" ? (
                <svg
                  viewBox="0 0 600 410"
                  role="img"
                  aria-label="Design board for a hiking app with a mountain illustration, feedback and color palette"
                >
                  <defs>
                    <filter
                      id="drop"
                      x="-30%"
                      y="-30%"
                      width="160%"
                      height="170%"
                    >
                      <feDropShadow
                        dx="0"
                        dy="7"
                        stdDeviation="6"
                        floodOpacity=".12"
                      />
                    </filter>
                  </defs>
                  <g transform="rotate(-7 128 120)" filter="url(#drop)">
                    <path fill="#ffe582" d="M46 48h163v148H46z" />
                    <path fill="#ecdaca" opacity=".8" d="M91 37h73v23H91z" />
                    <text
                      x="128"
                      y="108"
                      textAnchor="middle"
                      fontFamily="Caveat"
                      fontSize="31"
                    >
                      Explore the
                      <tspan x="128" dy="34">
                        outdoors!
                      </tspan>
                    </text>
                    <path
                      stroke="#e78840"
                      strokeWidth="3"
                      fill="none"
                      d="M74 158q45-9 106-3"
                    />
                  </g>
                  <path
                    d="M157 215q53 77 106 5m-19 3 22-8-4 22"
                    stroke="#25233c"
                    fill="none"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <g transform="rotate(5 418 180)" filter="url(#drop)">
                    <rect
                      x="292"
                      y="42"
                      width="245"
                      height="286"
                      rx="16"
                      fill="white"
                    />
                    <svg
                      x="304"
                      y="54"
                      width="221"
                      height="189"
                      viewBox="0 0 221 189"
                    >
                      <rect width="221" height="189" rx="9" fill="#ffb99c" />
                      <circle cx="149" cy="65" r="37" fill="#fff2ac" />
                      <path
                        fill="#aa91f4"
                        d="M0 132 80 36l50 64 44-27 47 48v68H0Z"
                      />
                      <path
                        fill="#fff4ec"
                        d="M46 77 80 36l29 37-24-13-9 11-6-9Z"
                      />
                      <path fill="#6851bc" d="M0 92q95 82 221-1v98H0Z" />
                      <path
                        fill="#312856"
                        d="M0 120q61-2 163 69H0ZM221 122q-74 14-146 67h146Z"
                      />
                      {[12, 32, 51, 180, 202].map((x, i) => (
                        <path
                          key={x}
                          transform={`translate(${x} ${[76, 95, 111, 97, 68][i]})`}
                          d="M0 0l-13 39h6l-12 23h16v27h6V62h16L7 39h6Z"
                          fill="#312856"
                        />
                      ))}
                    </svg>
                    <text x="311" y="279" fontWeight="750" fontSize="23">
                      Trailhead
                    </text>
                    <text x="311" y="304" fill="#655f75" fontSize="15">
                      Find your next hike
                    </text>
                  </g>
                  <g filter="url(#drop)">
                    <rect
                      x="54"
                      y="292"
                      width="212"
                      height="66"
                      rx="33"
                      fill="white"
                    />
                    {["#ffae90", "#ffe582", "#aa91f4", "#312856"].map(
                      (c, i) => (
                        <circle
                          key={c}
                          cx={89 + i * 47}
                          cy="325"
                          r="19"
                          fill={c}
                        />
                      ),
                    )}
                  </g>
                  {[
                    ["Maya", 219, 91, "#6945ea"],
                    ["Jon", 448, 299, "#087760"],
                  ].map(([n, x, y, c]) => (
                    <g
                      key={n}
                      className={n === "Maya" ? "cursorA" : "cursorB"}
                      transform={`translate(${x} ${y})`}
                      fill={String(c)}
                    >
                      <path
                        stroke="white"
                        strokeWidth="2"
                        d="M0 0 12 34l6-15 16-5Z"
                      />
                      <rect x="20" y="23" width="77" height="35" rx="12" />
                      <text
                        x="58"
                        y="47"
                        textAnchor="middle"
                        fontSize="18"
                        fill="white"
                      >
                        {n}
                      </text>
                    </g>
                  ))}
                </svg>
              ) : (
                <article>
                  {view === "Document" ? (
                    <>
                      <h3>Trailhead launch</h3>
                      <p>
                        Help hikers discover nearby trails and plan a weekend
                        outdoors.
                      </p>
                      <hr />
                      ✓　Choose a color palette
                      <br />
                      ○　Test the route finder
                      <br />
                      ○　Publish the trail guide
                    </>
                  ) : view === "Chat" ? (
                    <>
                      <h3># design</h3>
                      <b>Maya</b>
                      <p>How does the new mountain cover look?</p>
                      <b>Jon</b>
                      <p>Love the sunset. Let’s use it for launch!</p>
                    </>
                  ) : (
                    <>
                      <h3>trails.ts</h3>
                      <pre>{`const trails = [
  "Sunset Ridge",
  "Pine Loop"
]

export default trails`}</pre>
                    </>
                  )}
                </article>
              )}
            </div>
          </section>
        </main>
      </div>
      <section id="features">
        <h2>Four ways to work together.</h2>
        <div className="gridCards">
          {features.map(([i, t, p]) => (
            <article key={t}>
              <b className="tile">
                <Icon name={i} />
              </b>
              <h3>{t}</h3>
              <p>{p}</p>
              <a href="#preview" onClick={() => setView(i)}>
                Preview {t.toLowerCase()} <Icon name="Arrow" />
              </a>
            </article>
          ))}
        </div>
      </section>
      <section id="tour">
        <h2>How it works</h2>
        <ol>
          {[
            [
              "Create a workspace",
              "Give your project a name and open your first channel.",
            ],
            [
              "Invite your team",
              "Share an invitation link and choose who can edit or view.",
            ],
            [
              "Work together",
              "Open a document, board or code room to see live edits.",
            ],
          ].map(([title, body], i) => (
            <li key={title}>
              <span>0{i + 1}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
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
