import { useState } from "react";
import styles from "@/styles/Home.module.css";
import { extractValues } from "@/lib/extractValues";
import { compareValues, type ComparedValue } from "@/lib/compareValues";
import { groupByComponent } from "@/lib/groupByComponent";

export default function Home() {
  const [tokensInput, setTokensInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [findings, setFindings] = useState<ComparedValue[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleCheck() {
    let tokens: Record<string, string>;
    try {
      tokens = JSON.parse(tokensInput);
    } catch {
      setError("Tokens input isn't valid JSON.");
      setFindings(null);
      return;
    }

    setError(null);
    const extracted = extractValues(codeInput);
    setFindings(compareValues(extracted, tokens));
  }

  const grouped = findings ? groupByComponent(findings, codeInput) : null;
  const componentNames = grouped
    ? [
        ...Object.keys(grouped).filter((name) => name !== "Unattributed"),
        ...(grouped["Unattributed"] ? ["Unattributed"] : []),
      ]
    : [];

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div>
          <label htmlFor="tokens">Tokens (JSON)</label>
          <br />
          <textarea
            id="tokens"
            rows={10}
            cols={60}
            value={tokensInput}
            onChange={(e) => setTokensInput(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="code">Code</label>
          <br />
          <textarea
            id="code"
            rows={10}
            cols={60}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
          />
        </div>

        <button onClick={handleCheck}>Check</button>

        {error && <p>Error: {error}</p>}

        {findings && (
          <div className={styles.results}>
            {findings.length === 0 ? (
              <p className={styles.emptyState}>No drift detected. Everything conforms.</p>
            ) : (
              componentNames.map((name) => (
                <div key={name} className={styles.componentSection}>
                  <h3 className={styles.componentHeader}>{name}</h3>
                  <ul className={styles.findingsList}>
                    {(grouped?.[name] ?? []).map((finding, index) => (
                      <li key={index} className={styles.findingItem}>
                        [{finding.category}] {finding.value} (line {finding.line})
                        {finding.category === "drift" &&
                          ` — nearest token: ${finding.nearestToken} (${finding.nearestValue}), distance: ${
                            finding.type === "color" ? finding.colorDistance?.toFixed(1) : `${finding.percentOff}%`
                          }`}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
