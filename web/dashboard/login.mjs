export function loginHtml(invalid = false) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f8f5e9">
  <title>Admin login · Beat the Detour</title>
  <style>
    :root { font-family: 'Trebuchet MS', system-ui, sans-serif; color: #183f39; background: #faf7eb; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100svh; padding: 22px; background: radial-gradient(ellipse at 65% 38%, #fffdf5, transparent 68%), #faf7eb; }
    body::after { content: ''; position: fixed; z-index: -1; left: 0; right: 0; bottom: 0; height: 19vh; background: #dcebd0; clip-path: polygon(0 55%, 22% 72%, 48% 26%, 72% 66%, 100% 38%, 100% 100%, 0 100%); }
    .shell { width: min(100%, 1040px); min-height: calc(100svh - 44px); margin: auto; display: grid; grid-template-rows: auto 1fr; }
    header { display: flex; align-items: center; gap: 12px; font-size: 21px; font-weight: 900; }
    header svg { width: 48px; height: 48px; flex: none; }
    main { width: min(100%, 460px); align-self: center; justify-self: center; background: #fffef7; padding: clamp(26px, 5vw, 42px); border: 2px solid #c4d4bb; border-radius: 26px; box-shadow: 0 10px 0 #d7dfc5, 0 23px 40px #203e3820; }
    .route { display: flex; align-items: center; gap: 9px; margin-bottom: 20px; }
    .depot, .house { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; color: white; font-size: 23px; font-weight: 900; }
    .depot { background: #0d766a; } .house { background: #dd5822; }
    .road { width: 58px; height: 7px; border-radius: 10px; background: #95bea1; }
    .kicker { margin: 0; color: #0d766a; font-size: 13px; font-weight: 900; letter-spacing: .12em; text-transform: uppercase; }
    h1 { font-size: clamp(34px, 7vw, 44px); line-height: 1.08; margin: 7px 0 12px; letter-spacing: -.035em; }
    p { line-height: 1.5; }
    form { display: grid; gap: 17px; margin-top: 25px; }
    label { display: grid; gap: 7px; font-weight: 800; }
    input { width: 100%; min-height: 54px; padding: 12px 15px; font: inherit; font-size: 17px; border: 2px solid #c4d4bb; border-radius: 14px; background: white; color: #183f39; }
    input:focus-visible, button:focus-visible, a:focus-visible { outline: 4px solid #6744af; outline-offset: 3px; }
    button { min-height: 55px; border: 0; border-radius: 15px; background: #0d766a; color: white; font: inherit; font-size: 18px; font-weight: 900; cursor: pointer; box-shadow: 0 4px #125047; }
    button:hover { background: #125d55; }
    .error { padding: 12px; border-radius: 12px; background: #fff0e9; color: #8d321d; font-weight: 800; }
    a { display: inline-block; color: #0d766a; margin-top: 23px; font-weight: 850; }
    @media (max-width: 480px) { body { padding: 14px; } .shell { min-height: calc(100svh - 28px); } header { font-size: 18px; } header svg { width: 40px; height: 40px; } }
  </style>
</head>
<body>
  <div class="shell">
  <header><svg aria-hidden="true" viewBox="0 0 50 50"><rect x="1" y="1" width="48" height="48" rx="15" fill="#12786e"/><path d="M12 36h20c7 0 7-9 0-9H19c-7 0-7-10 0-10h11" fill="none" stroke="#fff8df" stroke-linecap="round" stroke-width="4"/><path d="M35 24Q19 8 35 7Q51 8 35 24" fill="#ffab54"/><circle cx="35" cy="13" r="3" fill="white"/><circle cx="12" cy="36" r="4" fill="#fff8df"/></svg><span>Beat the Detour</span></header>
  <main>
    <div class="route" aria-hidden="true"><span class="depot">◆</span><span class="road"></span><span class="house">⌂</span></div>
    <p class="kicker">Private board studio</p>
    <h1>Welcome back</h1>
    <p>Sign in to review maps and work on drafts.</p>
    ${invalid ? '<p class="error" role="alert">Username or password was incorrect. Try again.</p>' : ''}
    <form method="post" action="/admin/login">
      <label>Username<input name="username" type="text" autocomplete="username" required autofocus></label>
      <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
      <button type="submit">Open dashboard</button>
    </form>
    <a href="/">Back to game</a>
  </main>
  </div>
</body>
</html>`;
}
