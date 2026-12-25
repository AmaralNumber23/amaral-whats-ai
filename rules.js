export function allowed(config, channel, from) { return config.active && config.contacts.includes(`${channel}:${from}`); }
