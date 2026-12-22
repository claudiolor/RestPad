import { useMemo, useState } from 'react';
import type { SendRequestResult } from '../../../shared/models';

interface ResponsePanelProps {
  response: SendRequestResult | null;
  sending: boolean;
}

export function ResponsePanel({ response, sending }: ResponsePanelProps) {
  const [tab, setTab] = useState<'body' | 'headers'>('body');
  const formatted = useMemo(() => {
    if (!response?.ok || !response.isJson || !response.body) {
      return response?.ok ? response.body : '';
    }
    try {
      return JSON.stringify(JSON.parse(response.body), null, 2);
    } catch {
      return response.body;
    }
  }, [response]);

  return (
    <section className="response-panel" aria-label="Response">
      <header className="response-header">
        <h2>Response</h2>
        {response?.ok && (
          <div className="response-metrics">
            <span className={response.status < 400 ? 'success-text' : 'error-text'}>
              {response.status} {response.statusText}
            </span>
            <span>{response.durationMs} ms</span>
            <span>{response.byteCount.toLocaleString()} B</span>
          </div>
        )}
      </header>

      {sending && (
        <div className="response-loading" role="status">
          <span className="request-spinner" aria-hidden="true" />
          <span>Sending request…</span>
        </div>
      )}
      {!response && !sending && (
        <div className="empty-state compact">Send a request to inspect its response.</div>
      )}
      {response && !response.ok && (
        <div className="request-error" role="alert">
          <strong>{response.code.replaceAll('_', ' ')}</strong>
          <p>{response.error}</p>
        </div>
      )}
      {response?.ok && (
        <>
          <div className="tabs small-tabs">
            <button className={tab === 'body' ? 'active' : ''} onClick={() => setTab('body')}>
              Body
            </button>
            <button className={tab === 'headers' ? 'active' : ''} onClick={() => setTab('headers')}>
              Headers <span className="count-badge">{response.headers.length}</span>
            </button>
            <span className="final-url" title={response.finalUrl}>
              {response.finalUrl}
            </span>
          </div>
          {tab === 'body' ? (
            <pre className="response-body" aria-label="Response body">
              {formatted || '(empty response body)'}
            </pre>
          ) : (
            <div className="response-headers">
              {response.headers.map((header, index) => (
                <div className="response-header-row" key={`${header.key}-${index}`}>
                  <code>{header.key}</code>
                  <span>{header.value}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
