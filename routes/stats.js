const express = require('express');
const os = require('os');
const si = require('systeminformation');
const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [load, mem, disk, net] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.fsSize(),
      si.networkStats(),
    ]);

    res.json({
      cpu: {
        load: Math.round(load.currentLoad * 10) / 10,
        cores: os.cpus().length,
      },
      memory: {
        total: mem.total,
        used: mem.used,
        free: mem.free,
        percent: Math.round((mem.used / mem.total) * 100),
      },
      disk: disk.map((d) => ({
        fs: d.fs,
        mount: d.mount,
        size: d.size,
        used: d.used,
        available: d.available,
        percent: d.use,
      })),
      network: net.map((n) => ({
        iface: n.iface,
        rx_bytes: n.rx_bytes,
        tx_bytes: n.tx_bytes,
        rx_sec: Math.round(n.rx_sec || 0),
        tx_sec: Math.round(n.tx_sec || 0),
      })),
      uptime: os.uptime(),
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
