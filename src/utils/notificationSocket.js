import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import API_BASE_URL from '../apiConfig';

/*
 * Real-time notifications over STOMP, with SockJS fallback.
 *
 *  Endpoint : {API_BASE_URL}/ws-notifications   (SockJS uses http/https, it
 *             upgrades to ws/wss internally)
 *  Auth     : JWT passed both as a `?access_token=` query param (so the SockJS
 *             handshake is authenticated) and in the STOMP CONNECT headers.
 *  Channel  : every user subscribes to their own private queue
 *             "/user/queue/notifications".
 */

const WS_PATH = '/ws-notifications';
const USER_QUEUE = '/user/queue/notifications';

/**
 * Open a STOMP connection and subscribe to the current user's queue.
 *
 * @param {object}   opts
 * @param {string}   opts.token       JWT access token.
 * @param {function} opts.onMessage   called with each parsed notification object.
 * @param {function} [opts.onStatus]  called with 'connected' | 'disconnected'.
 * @returns {Client} the STOMP client (call .deactivate() to disconnect).
 */
export const connectNotificationsSocket = ({ token, onMessage, onStatus }) => {
  if (!token) return null;

  const url = `${API_BASE_URL}${WS_PATH}?access_token=${encodeURIComponent(token)}`;

  const client = new Client({
    // SockJS factory enables the http long-polling fallback automatically.
    webSocketFactory: () => new SockJS(url),
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: 5000,          // auto-reconnect every 5s if the link drops
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    debug: () => {},               // silence the verbose STOMP logs
  });

  client.onConnect = () => {
    onStatus?.('connected');
    client.subscribe(USER_QUEUE, (frame) => {
      try {
        const payload = JSON.parse(frame.body);
        onMessage?.(payload);
      } catch (err) {
        console.warn('Notification parse error:', err.message);
      }
    });
  };

  client.onWebSocketClose = () => onStatus?.('disconnected');
  client.onStompError = (frame) =>
    console.warn('STOMP error:', frame.headers?.message || frame.body);

  client.activate();
  return client;
};

/** Cleanly tear down a STOMP client. */
export const disconnectNotificationsSocket = (client) => {
  try { client?.deactivate(); } catch { /* already gone */ }
};
