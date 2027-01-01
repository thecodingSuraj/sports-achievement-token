const STORAGE_PREFIX = "sat_tx_session_v1";

function keyFor(chainId, contractAddress) {
  return `${STORAGE_PREFIX}_${chainId}_${(contractAddress || "none").toLowerCase()}`;
}

export function loadSessionTxs(chainId, contractAddress) {
  if (!chainId || !contractAddress) return [];
  try {
    const raw = localStorage.getItem(keyFor(chainId, contractAddress));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSessionTxs(chainId, contractAddress, txs) {
  if (!chainId || !contractAddress) return;
  try {
    localStorage.setItem(keyFor(chainId, contractAddress), JSON.stringify(txs.slice(0, 120)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSessionTxs(chainId, contractAddress) {
  if (!chainId || !contractAddress) return;
  try {
    localStorage.removeItem(keyFor(chainId, contractAddress));
  } catch {
    // Ignore
  }
}

/**
 * Merges session transactions (which include pending, rejected, cancelled, and
 * human-readable activity labels) with real confirmed on-chain event logs.
 * Deduplicates by transaction hash + type.
 */
export function mergeTimelineRecords(sessionTxs, chainEvents) {
  const byHashAndType = new Map();

  for (const ev of chainEvents) {
    const key = `${(ev.txHash || "").toLowerCase()}::${ev.type === "Initial Mint" ? "Mint" : "Event"}`;
    byHashAndType.set(key, ev);
  }

  const merged = [...chainEvents];

  for (const sTx of sessionTxs) {
    if (!sTx.txHash) {
      merged.push(sTx);
      continue;
    }

    const matchIndex = merged.findIndex(
      (item) =>
        item.txHash &&
        item.txHash.toLowerCase() === sTx.txHash.toLowerCase() &&
        item.source === "chain"
    );

    if (matchIndex >= 0) {
      // Enrich the real on-chain log with UI label / exact submission metadata
      merged[matchIndex] = {
        ...merged[matchIndex],
        type: sTx.type || merged[matchIndex].type,
        label: sTx.label || merged[matchIndex].label,
        timestamp: sTx.timestamp || merged[matchIndex].timestamp,
        status: sTx.status === "pending" ? "confirmed" : sTx.status,
      };
    } else {
      merged.push(sTx);
    }
  }

  return merged.sort((a, b) => {
    const tA = a.timestamp || 0;
    const tB = b.timestamp || 0;
    if (a.status === "pending" && b.status !== "pending") return -1;
    if (b.status === "pending" && a.status !== "pending") return 1;
    if (tB !== tA) return tB - tA;
    return (b.blockNumber || 0) - (a.blockNumber || 0);
  });
}
