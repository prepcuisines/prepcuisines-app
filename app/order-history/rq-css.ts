export const RQ_CSS = `
.pc-rq-card { margin-top: 24px; padding: 22px 22px 24px; border: 1px solid rgba(45,53,16,0.1); border-radius: 16px; background: #fff; }
.pc-rq-h { margin: 0 0 14px; font-family: 'Playfair Display', serif; font-size: 24px; font-weight: 500; color: #2d3510; }
.pc-rq-reasons { display: grid; gap: 10px; margin-bottom: 20px; }
.pc-rq-reason { display: grid; gap: 2px; min-height: 56px; padding: 12px 14px; border: 1.5px solid rgba(45,53,16,0.18); border-radius: 12px; background: #fff; text-align: left; cursor: pointer; color: #2d3510; font-family: inherit; }
.pc-rq-reason strong { font-size: 15px; font-weight: 600; }
.pc-rq-reason small { font-size: 13px; color: #6b6f5a; }
.pc-rq-reason.on { border-color: #2d3510; background: #f5f2ec; box-shadow: inset 0 0 0 1px #2d3510; }
.pc-rq-label { display: block; margin: 0 0 6px; font-size: 14px; font-weight: 600; color: #2d3510; }
.pc-rq-text { width: 100%; margin-bottom: 18px; padding: 12px; border: 1.5px solid rgba(45,53,16,0.18); border-radius: 12px; font-size: 16px; font-family: inherit; color: #2d3510; }
.pc-rq-note { margin: 12px 0 0; font-size: 13px; line-height: 1.55; color: #6b6f5a; }
.pc-rq-error { margin: 14px 0 0; padding: 10px 12px; border-radius: 10px; background: #fdecea; color: #8f1d1d; font-size: 14px; }
.pc-rq-btn { display: inline-flex; align-items: center; justify-content: center; min-height: 50px; margin-top: 18px; padding: 0 28px; border: 0; border-radius: 999px; background: #2d3510; color: #f5f2ec; font-size: 15px; font-weight: 700; font-family: inherit; cursor: pointer; text-decoration: none; }
.pc-rq-btn.ghost { background: #fff; color: #2d3510; border: 1.5px solid #2d3510; }
.pc-rq-btn:disabled { opacity: 0.5; cursor: default; }
.pc-rq-thread { list-style: none; margin: 18px 0 0; padding: 0; display: grid; gap: 10px; }
.pc-rq-msg { padding: 12px 14px; border-radius: 14px; background: #f5f2ec; color: #2d3510; }
.pc-rq-msg.admin { background: #e9eed9; }
.pc-rq-msg small { display: block; margin-bottom: 4px; font-size: 12px; color: #6b6f5a; }
.pc-rq-msg p { margin: 0; font-size: 15px; line-height: 1.55; white-space: pre-line; overflow-wrap: anywhere; }
.pc-rq-photos { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.pc-rq-photos img { width: 84px; height: 84px; object-fit: cover; border-radius: 10px; }
.pc-rq-status { display: inline-block; padding: 5px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #f1e6bd; color: #5e4a0a; }
.pc-rq-status.approved { background: #dde8c8; color: #2d3510; }
.pc-rq-status.declined, .pc-rq-status.closed { background: #ece8df; color: #4a4a40; }
`
