const pty = require('node-pty');

function setupTerminalSocket(io) {
  const terminalNsp = io.of('/terminal');

  // Auth guard on namespace
  terminalNsp.use((socket, next) => {
    const session = socket.request.session;
    if (session && session.authenticated) {
      return next();
    }
    next(new Error('Unauthorized'));
  });

  terminalNsp.on('connection', (socket) => {
    const ptyProcess = pty.spawn('/bin/bash', [], {
      name: 'xterm-color',
      cols: 80,
      rows: 24,
      cwd: process.env.HOME || '/root',
      env: {
        ...process.env,
        TERM: 'xterm-color',
        COLORTERM: 'truecolor',
      },
    });

    ptyProcess.onData((data) => {
      socket.emit('output', data);
    });

    socket.on('input', (data) => {
      ptyProcess.write(data);
    });

    socket.on('resize', ({ cols, rows }) => {
      if (cols > 0 && rows > 0) {
        ptyProcess.resize(cols, rows);
      }
    });

    socket.on('disconnect', () => {
      ptyProcess.kill();
    });
  });
}

module.exports = setupTerminalSocket;
