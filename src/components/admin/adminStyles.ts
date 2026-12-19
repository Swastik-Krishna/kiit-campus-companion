// Scoped to the web-only administration route. Colors are supplied by the shared theme.
export const adminStyles = `
.admin-shell{flex:1;min-height:0;overflow:auto;background:var(--background);color:var(--text);font:15px InterRegular,system-ui,sans-serif}
.admin-shell *{box-sizing:border-box}
.admin-wrap{max-width:1370px;margin:0 auto;padding:40px clamp(18px,4vw,60px) 60px}
.admin-header{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:32px;flex-wrap:wrap}
.admin-shell h1,.admin-shell h2,.admin-shell h3{font-family:SpaceGroteskBold,system-ui,sans-serif;line-height:1.15;margin:0;color:var(--text)}
.admin-shell h1{font-size:clamp(28px,4vw,40px);letter-spacing:-1px;margin-top:8px}
.admin-shell h2{font-size:25px;letter-spacing:-.45px}
.admin-shell h3{font-size:18px}
.admin-shell p{margin:5px 0;line-height:1.6;color:var(--muted)}
.admin-kicker{font:13px InterSemiBold,system-ui,sans-serif;color:var(--accent)}
.admin-layout{display:grid;grid-template-columns:225px minmax(0,1fr);gap:24px;align-items:start}
.admin-nav{display:grid;gap:6px;background:var(--surface);border:1px solid var(--border);border-radius:18px;padding:10px;position:sticky;top:18px}
.admin-nav button{background:transparent;border:1px solid transparent;color:var(--text);border-radius:12px;text-align:left;padding:14px;display:grid;gap:4px;cursor:pointer;font:inherit}
.admin-nav button:hover,.admin-nav .admin-nav-active{background:var(--accentSurface);color:var(--accent)}
.admin-nav small{font-size:12px;color:var(--muted);line-height:1.45}
.admin-content,.admin-stack{display:grid;gap:20px;min-width:0}
.admin-panel{border:1px solid var(--border);border-radius:18px;background:var(--surface);padding:clamp(16px,2.5vw,25px);display:grid;gap:18px;min-width:0}
.admin-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap}
.admin-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.admin-field{display:grid;gap:6px;align-content:start;min-width:0;font:13px InterSemiBold,system-ui,sans-serif}
.admin-wide{grid-column:1/-1}
.admin-shell input:not([type=file]),.admin-shell select,.admin-shell textarea{width:100%;min-width:0;border:1px solid var(--inputBorder);border-radius:10px;min-height:44px;padding:10px 12px;background:var(--background);color:var(--text);font:15px InterRegular,system-ui,sans-serif}
.admin-shell textarea{resize:vertical;min-height:104px;line-height:1.5}
.admin-shell input[type=file]{color:var(--text);max-width:100%;font:13px InterRegular,system-ui,sans-serif}
.admin-shell button:focus-visible,.admin-shell a:focus-visible,.admin-shell input:focus-visible,.admin-shell select:focus-visible,.admin-shell textarea:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.admin-shell .admin-button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 16px;border:1px solid var(--border);border-radius:11px;background:var(--surface);color:var(--accent);font:14px InterSemiBold,system-ui,sans-serif;text-decoration:none;cursor:pointer;text-align:center}
.admin-shell .admin-primary{background:var(--hero);color:var(--onHero);border-color:var(--hero)}
.admin-shell .admin-button:not(:disabled):hover{filter:brightness(.93)}
.admin-shell button:disabled,.admin-shell input:disabled,.admin-shell textarea:disabled,.admin-shell select:disabled{opacity:.6;cursor:not-allowed}
.admin-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.admin-subtle{font-size:13px;color:var(--muted)}
.admin-error{color:var(--error);font-size:14px;line-height:1.5}
.admin-success{color:var(--paperInk);background:var(--paperSurface);border-radius:10px;padding:12px;font-size:14px}
.admin-list{display:grid;gap:10px}
.admin-row{border:1px solid var(--border);border-radius:12px;padding:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.admin-row strong{display:block;margin-bottom:4px}
.admin-row p{font-size:13px;margin:0}
.admin-table-wrap{overflow:auto;max-height:480px;border:1px solid var(--border);border-radius:12px}
.admin-table{border-collapse:collapse;width:100%;font-size:13px;text-align:left}
.admin-table th,.admin-table td{white-space:normal;min-width:90px;padding:11px;border-bottom:1px solid var(--border);vertical-align:top;overflow-wrap:anywhere}
.admin-table th{background:var(--control);position:sticky;top:0;z-index:1;color:var(--muted);font-weight:600}
.admin-table td:first-child,.admin-table th:first-child{min-width:50px}
.admin-table .admin-invalid{color:var(--error)}
.admin-skeleton{height:52px;background:var(--skeleton);border-radius:12px}
.admin-access{max-width:600px;margin:50px auto;text-align:center;justify-items:center}
@media(max-width:800px){.admin-wrap{padding-top:24px}.admin-layout{grid-template-columns:minmax(0,1fr)}.admin-nav{position:static;grid-template-columns:repeat(2,minmax(0,1fr))}.admin-nav small{display:none}}
@media(max-width:520px){.admin-fields{grid-template-columns:minmax(0,1fr)}.admin-nav button{padding:10px}.admin-row{align-items:flex-start}}
`;
