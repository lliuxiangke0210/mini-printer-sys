const LOG_LEVELS = { DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3 }

let currentLevel = LOG_LEVELS.DEBUG

export function setLogLevel(level) {
  if (LOG_LEVELS.hasOwnProperty(level)) {
    currentLevel = LOG_LEVELS[level]
  }
}

function formatMsg(tag, msg) {
  const ts = new Date().toLocaleTimeString()
  return `[${ts}][${tag}] ${msg}`
}

export function debug(tag, msg, ...args) {
  if (currentLevel <= LOG_LEVELS.DEBUG) {
    console.log(formatMsg(tag, msg), ...args)
  }
}

export function info(tag, msg, ...args) {
  if (currentLevel <= LOG_LEVELS.INFO) {
    console.log(formatMsg(tag, msg), ...args)
  }
}

export function warn(tag, msg, ...args) {
  if (currentLevel <= LOG_LEVELS.WARN) {
    console.warn(formatMsg(tag, msg), ...args)
  }
}

export function error(tag, msg, ...args) {
  if (currentLevel <= LOG_LEVELS.ERROR) {
    console.error(formatMsg(tag, msg), ...args)
  }
}

export default { debug, info, warn, error, setLogLevel }
