const Docker = require('dockerode');

let docker;
try {
  docker = new Docker({ socketPath: '/var/run/docker.sock' });
} catch {
  docker = null;
}

function setupDockerLogsSocket(io) {
  const logsNsp = io.of('/docker-logs');

  logsNsp.use((socket, next) => {
    const session = socket.request.session;
    if (session && session.authenticated) {
      return next();
    }
    next(new Error('Unauthorized'));
  });

  logsNsp.on('connection', (socket) => {
    let logStream = null;

    socket.on('subscribe', async (containerId) => {
      if (!docker) {
        socket.emit('error', 'Docker unavailable');
        return;
      }
      try {
        const container = docker.getContainer(containerId);
        logStream = await container.logs({
          follow: true,
          stdout: true,
          stderr: true,
          tail: 100,
        });

        logStream.on('data', (chunk) => {
          // Docker multiplexed stream: first 8 bytes are header
          if (chunk.length > 8) {
            socket.emit('log', chunk.slice(8).toString('utf8'));
          } else {
            socket.emit('log', chunk.toString('utf8'));
          }
        });

        logStream.on('end', () => {
          socket.emit('log', '\r\n[Stream ended]\r\n');
        });

        logStream.on('error', (err) => {
          socket.emit('error', err.message);
        });
      } catch (err) {
        socket.emit('error', err.message);
      }
    });

    socket.on('unsubscribe', () => {
      if (logStream) {
        logStream.destroy();
        logStream = null;
      }
    });

    socket.on('disconnect', () => {
      if (logStream) {
        logStream.destroy();
        logStream = null;
      }
    });
  });
}

module.exports = setupDockerLogsSocket;
