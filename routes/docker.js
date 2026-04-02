const express = require('express');
const Docker = require('dockerode');
const router = express.Router();

let docker;
try {
  docker = new Docker({ socketPath: '/var/run/docker.sock' });
} catch (e) {
  docker = null;
}

function dockerUnavailable(res) {
  return res.status(503).json({ error: 'Docker unavailable', available: false });
}

async function getDocker() {
  if (!docker) return null;
  try {
    await docker.ping();
    return docker;
  } catch {
    return null;
  }
}

// List all containers
router.get('/containers', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  try {
    const containers = await d.listContainers({ all: true });
    res.json({ available: true, containers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start a container
router.post('/containers/:id/start', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  try {
    const container = d.getContainer(req.params.id);
    await container.start();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stop a container
router.post('/containers/:id/stop', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  try {
    const container = d.getContainer(req.params.id);
    await container.stop();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Remove a container
router.delete('/containers/:id', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  try {
    const container = d.getContainer(req.params.id);
    await container.remove({ force: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List images
router.get('/images', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  try {
    const images = await d.listImages({ all: false });
    res.json({ available: true, images });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Run a new container
router.post('/containers/run', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  const { image, name, ports, env, cmd } = req.body;
  if (!image) return res.status(400).json({ error: 'image is required' });

  try {
    // Build PortBindings from "8080:80" style strings
    const ExposedPorts = {};
    const PortBindings = {};
    if (ports && Array.isArray(ports)) {
      for (const p of ports) {
        const [host, container] = p.split(':');
        const key = `${container}/tcp`;
        ExposedPorts[key] = {};
        PortBindings[key] = [{ HostPort: host }];
      }
    }

    // On Render (and other restricted DinD environments) iptables is disabled,
    // so bridge networking and PortBindings don't work. Use host networking instead.
    const useHostNetwork = process.env.DOCKER_USE_HOST_NETWORK !== 'false';
    const networkMode = useHostNetwork ? 'host' : 'bridge';

    const container = await d.createContainer({
      Image: image,
      name: name || undefined,
      Env: env || [],
      Cmd: cmd ? cmd.split(' ') : undefined,
      ExposedPorts: networkMode === 'bridge' ? ExposedPorts : undefined,
      HostConfig: {
        NetworkMode: networkMode,
        PortBindings: networkMode === 'bridge' ? PortBindings : undefined,
      },
    });
    await container.start();
    res.json({ success: true, id: container.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Docker system info
router.get('/info', async (req, res) => {
  const d = await getDocker();
  if (!d) return dockerUnavailable(res);
  try {
    const info = await d.info();
    res.json({ available: true, info });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
