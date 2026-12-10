import { useState, useEffect } from 'react'
import './App.css'
import { compressContext, truncateContext } from './compression'
import { countTokens } from './tokenizer'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts'


const sampleDatasets = {
  'Technical Conversation': `I am learning Java and Spring Boot for software development. My project uses React for the frontend and MySQL for database management. I have completed 50 coding problems and want to solve 100 more. My API project uses version 2.1 and runs on port 8080. I need to improve my DSA and programming skills.`,

  'AI Agent Conversation': `The AI agent receives a user request and analyzes the available context. It uses three tools to collect information and stores important results. The first API call takes 2 seconds and the second takes 3 seconds. The agent must preserve user instructions, important identifiers and previous decisions. The final response should be accurate and concise.`,

  'General Knowledge': `Artificial intelligence is a branch of computer science that focuses on building intelligent machines. Machine learning allows computers to learn patterns from data. Deep learning uses neural networks with multiple layers. These technologies are used in healthcare, education, transportation and many other fields. Responsible AI development requires transparency and safety.`,

  'Numbers and Important Facts': `Project ContextLab was started in 2026. The system processes 15000 records and stores 250 important facts. The current target is 60% retention with a maximum response time of 2.5 seconds. The project uses React version 19, Node version 25 and API version 2.1. The final evaluation will compare 3 compression methods across 40%, 60% and 80% retention levels.`
}

function App() {
  const [context, setContext] = useState('')
  const [message, setMessage] = useState('')
  const [result, setResult] = useState(null)
  const [activePage, setActivePage] = useState('Dashboard')
  const [experimentResults, setExperimentResults] = useState([])
  const [benchmarkResults, setBenchmarkResults] = useState([])
  const [benchmarkHistory, setBenchmarkHistory] = useState(() => {
  const savedHistory = localStorage.getItem('contextlab-benchmark-history')
  return savedHistory ? JSON.parse(savedHistory) : []
})
  const [selectedDataset, setSelectedDataset] = useState('')
  const [retention, setRetention] = useState(0.4)
  useEffect(() => {
  localStorage.setItem(
    'contextlab-benchmark-history',
    JSON.stringify(benchmarkHistory)
  )
}, [benchmarkHistory])

  const tokenCount = context.trim()
    ? context.trim().split(/\s+/).filter(Boolean).length
    : 0

  function handleCompress() {
    if (!context.trim()) {
      setMessage('Please enter some context first.')
      return
    }

    const output = compressContext(context, retention)

    setResult({
      ...output,
      originalTokens: countTokens(context),
      compressedTokens: countTokens(output.compressedText)
    })

    setMessage('Context compressed successfully!')
  }

  function runExperiments() {
    if (!context.trim()) {
      setExperimentResults([])
      setMessage('Please enter some context first.')
      return
    }

    const levels = [0.4, 0.6, 0.8]

    const results = levels.map(level => {
      const output = compressContext(context, level)

      const preservedFacts = output.protectedFacts.filter(fact =>
        new RegExp(
          `(^|[^a-z0-9])${fact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`,
          'i'
        ).test(output.compressedText)
      )

      const missingFacts = output.protectedFacts.filter(
        fact => !preservedFacts.includes(fact)
      )

      const preservationRate = output.protectedFacts.length > 0
        ? (preservedFacts.length / output.protectedFacts.length) * 100
        : 100

      return {
        ...output,
        retention: level * 100,
        originalTokens: countTokens(context),
        compressedTokens: countTokens(output.compressedText),
        preservedFacts,
        missingFacts,
        preservationRate
      }
    })

    setExperimentResults(results)
    setMessage('Experiments completed successfully!')
  }
  const runBenchmarks = () => {
  if (!context.trim()) {
    setMessage('Please enter some context first.')
    setBenchmarkResults([])
    return
  }

  const levels = [0.4, 0.6, 0.8]

  const originalWords = context.trim().split(/\s+/).length
  const originalTokens = countTokens(context)

  const results = []

  levels.forEach(level => {
    const compressed = compressContext(context, level)
    const originalFacts = compressed.protectedFacts

    const methods = [
      {
        name: 'Original Context',
        text: context.trim()
      },
      {
        name: 'Extractive Compression',
        text: compressed.compressedText
      },
      {
        name: 'Simple Truncation',
        text: truncateContext(context, level)
      }
    ]

    methods.forEach(method => {
      const outputWords = method.text
        ? method.text.split(/\s+/).length
        : 0

      const outputTokens = countTokens(method.text)

      const preservedFacts = originalFacts.filter(fact => {
        const escaped = fact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = new RegExp(
          `(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`,
          'i'
        )
        return regex.test(method.text)
      })

      results.push({
        retention: `${level * 100}%`,
        method: method.name,
        words: outputWords,
        tokens: outputTokens,
        actualRetention: originalWords > 0
          ? Number((outputWords / originalWords * 100).toFixed(1))
          : 0,
        tokenReduction: originalTokens > 0
          ? Number(((originalTokens - outputTokens) / originalTokens * 100).toFixed(1))
          : 0,
        factPreservation: originalFacts.length > 0
          ? Number((preservedFacts.length / originalFacts.length * 100).toFixed(1))
          : 100
      })
    })
  })
  const datasetName = selectedDataset || 'Custom Dataset'

setBenchmarkHistory(previous => [
  ...previous.filter(item => item.dataset !== datasetName),
  {
    dataset: datasetName,
    results: results
  }
])

  setBenchmarkResults(results)
  setMessage('Benchmark comparison completed.')
}
const exportBenchmarkCSV = () => {
  const headers = [
    'Dataset',
    'Retention',
    'Method',
    'Words',
    'Tokens',
    'Token Reduction',
    'Fact Preservation'
  ]

  const rows = benchmarkHistory.flatMap(item =>
    item.results.map(result => [
      item.dataset,
      result.retention,
      result.method,
      result.words,
      result.tokens,
      result.tokenReduction,
      result.factPreservation
    ])
  )

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n')

  const blob = new Blob([csvContent], {
    type: 'text/csv;charset=utf-8;'
  })

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = 'contextlab-benchmark-results.csv'
  link.click()

  URL.revokeObjectURL(url)
}
  function changePage(page) {
    setActivePage(page)
    setMessage('')
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>ContextLab</h2>
        <p className="tagline">AI Context Compression</p>

        <nav>
          {['Dashboard', 'Compression', 'Experiments', 'About Project'].map(page => (
            <div
              key={page}
              className={`nav-item ${activePage === page ? 'active' : ''}`}
              onClick={() => changePage(page)}
            >
              {page}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          Research Project · 2026
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>{activePage}</h1>
            <p>
              {activePage === 'Experiments'
                ? 'Compare different context compression levels.'
                : activePage === 'About Project'
                  ? 'Learn about the ContextLab research prototype.'
                  : 'Analyze and compress your AI context.'}
            </p>
          </div>

          <span className="status">System Ready</span>
        </header>

        {/* EXPERIMENTS PAGE */}

        {activePage === 'Experiments' && (
          <section className="workspace">
            <h2>Compression Experiments</h2>
            <p>
              Compare the output at 40%, 60%, and 80% target retention levels.
            </p>

           
<label htmlFor="dataset-select">
  Choose a Sample Dataset
</label>

<select
  id="dataset-select"
  defaultValue=""
  onChange={(e) => {
    const selected = e.target.value

    if (selected) {
  setSelectedDataset(selected)
  setContext(sampleDatasets[selected])
  setExperimentResults([])
  setBenchmarkResults([])
  setMessage('')
}
  }}
>
  <option value="">Select a dataset</option>

  {Object.keys(sampleDatasets).map(dataset => (
    <option key={dataset} value={dataset}>
      {dataset}
    </option>
  ))}
</select>

            <textarea
              value={context}
              onChange={(e) => {
                setContext(e.target.value)
                setExperimentResults([])
                setMessage('')
              }}
              placeholder="Paste your context here to run experiments..."
            />

            <div className="input-footer">
              <span>{tokenCount} approximate words</span>

              <button onClick={() => {
                setContext('')
                setExperimentResults([])
                setMessage('')
              }}>
                Clear
              </button>
            </div>

            <button className="compress-btn" onClick={runExperiments}>
              Run Experiments
            </button>
            <button className="compress-btn" onClick={runBenchmarks}>
  Run Benchmark Comparison
</button>
{benchmarkResults.length > 0 && (
  <div className="table-wrapper">
    <h3>Benchmark Comparison Results</h3>

    <table className="experiment-table">
      <thead>
        <tr>
          <th>Retention</th>
          <th>Method</th>
          <th>Words</th>
          <th>Tokens</th>
          <th>Token Reduction</th>
          <th>Fact Preservation</th>
        </tr>
      </thead>

      <tbody>
        {benchmarkResults.map((item, index) => (
          <tr key={index}>
            <td>{item.retention}</td>
            <td>{item.method}</td>
            <td>{item.words}</td>
            <td>{item.tokens}</td>
            <td>{item.tokenReduction}%</td>
            <td>{item.factPreservation}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)}
     
{benchmarkResults.length > 0 && (
  <div className="result-box">
    <h2>Benchmark Analysis</h2>

<h3>Token Reduction by Method</h3>

<div style={{ width: '100%', height: 320 }}>
  <ResponsiveContainer width="100%" height="100%">
    <BarChart
      data={[40, 60, 80].map(level => {
        const extractive = benchmarkResults.find(
          item => item.retention === `${level}%` &&
            item.method === 'Extractive Compression'
        )

        const truncation = benchmarkResults.find(
          item => item.retention === `${level}%` &&
            item.method === 'Simple Truncation'
        )

        return {
          retention: `${level}%`,
          extractive: extractive?.tokenReduction ?? 0,
          truncation: truncation?.tokenReduction ?? 0
        }
      })}
    >
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="retention" />
      <YAxis domain={[0, 100]} />
      <Tooltip formatter={value => `${value}%`} />
      <Bar
        dataKey="extractive"
        name="Extractive Compression"
        fill="#6366f1"
      />
      <Bar
        dataKey="truncation"
        name="Simple Truncation"
        fill="#16a34a"
      />
    </BarChart>
  </ResponsiveContainer>
</div>


    <p>
      The following analysis compares all three methods
      at different target retention levels.
    </p>

    {['40%', '60%', '80%'].map(level => {
      const levelResults = benchmarkResults
        .filter(item => item.retention === level)

      const bestMethod = levelResults
  .filter(item => item.method !== 'Original Context')
  .sort((a, b) => {
    if (a.factPreservation !== b.factPreservation) {
      return b.factPreservation - a.factPreservation
    }

    return b.tokenReduction - a.tokenReduction
  })[0]

      return (
        <div className="result-stats" key={level}>
          <h3>{level} Retention Analysis</h3>

          <p>
            <strong>Best method:</strong> {bestMethod.method}
          </p>

          <p>
            <strong>Fact preservation:</strong>{' '}
            {bestMethod.factPreservation}%
          </p>

          <p>
            <strong>Token reduction:</strong>{' '}
            {bestMethod.tokenReduction}%
          </p>
        </div>
      )
    })}

    <p>
      <strong>Evaluation criteria:</strong> Methods are compared
      first by fact preservation and then by token reduction.
    </p>

    <p>
      Note: Fact preservation measures literal matching of
      detected facts. It does not establish semantic quality
      or guarantee that the original meaning is preserved.
    </p>
  </div>
)}

{benchmarkHistory.length > 0 && (
  <div className="result-box">
    <h2>Overall Dataset Comparison</h2>
    <button
  className="primary-button"
  onClick={exportBenchmarkCSV}
  disabled={benchmarkHistory.length === 0}
>
  Export Results (CSV)
</button>

    <p>
      Average performance across 40%, 60%, and 80%
      retention levels.
    </p>

    <div className="table-wrapper">
      <table className="experiment-table">
        <thead>
          <tr>
            <th>Dataset</th>
            <th>Method</th>
            <th>Avg. Token Reduction</th>
            <th>Avg. Fact Preservation</th>
          </tr>
        </thead>

        <tbody>
          {benchmarkHistory.map(item => {
            const methods = [
              'Extractive Compression',
              'Simple Truncation'
            ]

            return methods.map(method => {
              const rows = item.results.filter(
                result => result.method === method
              )

              const avgReduction = rows.length
                ? rows.reduce(
                    (sum, result) => sum + result.tokenReduction, 0
                  ) / rows.length
                : 0

              const avgPreservation = rows.length
                ? rows.reduce(
                    (sum, result) => sum + result.factPreservation, 0
                  ) / rows.length
                : 0

              return (
                <tr key={`${item.dataset}-${method}`}>
                  <td>{item.dataset}</td>
                  <td>{method}</td>
                  <td>{avgReduction.toFixed(1)}%</td>
                  <td>{avgPreservation.toFixed(1)}%</td>
                </tr>
              )
            })
          })}
        </tbody>
      </table>
    </div>
  </div>
)}


            {experimentResults.length > 0 && (
              <div className="result-box">

                {/* EXPERIMENT COMPARISON */}

                <h2>Experiment Comparison</h2>

                <div className="table-wrapper">
                  <table className="experiment-table">
                    <thead>
                      <tr>
                        <th>Target Retention</th>
                        <th>Words Retained</th>
                        <th>Tokens</th>
                        <th>Actual Retention</th>
                        <th>Token Reduction</th>
                      </tr>
                    </thead>

                    <tbody>
                      {experimentResults.map(item => {
                        const actualRetention = item.originalWords > 0
                          ? (item.compressedWords / item.originalWords) * 100
                          : 0

                        const tokenReduction = item.originalTokens > 0
                          ? ((item.originalTokens - item.compressedTokens) /
                              item.originalTokens) * 100
                          : 0

                        return (
                          <tr key={item.retention}>
                            <td>{item.retention}%</td>
                            <td>
                              {item.compressedWords} / {item.originalWords}
                            </td>
                            <td>
                              {item.compressedTokens} / {item.originalTokens}
                            </td>
                            <td>{actualRetention.toFixed(1)}%</td>
                            <td>{tokenReduction.toFixed(1)}%</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* PROTECTED FACTS PRESERVATION */}

                <h3>Protected Facts Preservation</h3>

                {experimentResults.map(item => (
                  <div
                    key={`facts-${item.retention}`}
                    className="result-stats"
                  >
                    <p>
                      <strong>{item.retention}% Target Retention</strong>
                    </p>

                    <p>
                      <strong>Preserved ({item.preservedFacts.length}):</strong>{' '}
                      {item.preservedFacts.length > 0
                        ? item.preservedFacts.join(', ')
                        : 'None'}
                    </p>

                    <p>
                      <strong>Missing ({item.missingFacts.length}):</strong>{' '}
                      {item.missingFacts.length > 0
                        ? item.missingFacts.join(', ')
                        : 'None'}
                    </p>

                    <p>
                      <strong>Preservation Rate:</strong>{' '}
                      {item.preservationRate.toFixed(1)}%
                    </p>
                  </div>
                ))}

                {/* OVERALL QUALITY EVALUATION */}

                <h3>Overall Quality Evaluation</h3>

                {experimentResults.map(item => {
                  const tokenReduction = item.originalTokens > 0
                    ? ((item.originalTokens - item.compressedTokens) /
                        item.originalTokens) * 100
                    : 0

                  const actualRetention = item.originalWords > 0
                    ? (item.compressedWords / item.originalWords) * 100
                    : 0

                  const qualityScore =
                    (tokenReduction * 0.4) +
                    (item.preservationRate * 0.6)

                  return (
                    <div
                      key={`quality-${item.retention}`}
                      className="result-stats"
                    >
                      <h4>{item.retention}% Target Retention</h4>

                      <p>
                        <strong>Token Reduction:</strong>{' '}
                        {tokenReduction.toFixed(1)}%
                      </p>

                      <p>
                        <strong>Actual Retention:</strong>{' '}
                        {actualRetention.toFixed(1)}%
                      </p>

                      <p>
                        <strong>Facts Preservation:</strong>{' '}
                        {item.preservationRate.toFixed(1)}%
                      </p>

                      <p>
                        <strong>Combined Evaluation Score:</strong>{' '}
                        {qualityScore.toFixed(1)}%
                      </p>
                    </div>
                  )
                })}

                <p className="message">
                  {/* VISUAL ANALYTICS */}

<h3>Visual Analytics</h3>

<h4>Token Reduction Comparison</h4>

<div style={{ width: '100%', height: 300 }}>
  <ResponsiveContainer width="100%" height="100%">
    <BarChart
      data={experimentResults.map(item => ({
        retention: `${item.retention}%`,
        reduction: item.originalTokens > 0
          ? Number(
              (((item.originalTokens - item.compressedTokens) /
                item.originalTokens) * 100).toFixed(1)
            )
          : 0
      }))}
    >
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="retention" />
      <YAxis domain={[0, 100]} />
      <Tooltip formatter={(value) => `${value}%`} />
      <Bar dataKey="reduction" name="Token Reduction" fill="#6366f1" />
    </BarChart>
  </ResponsiveContainer>
</div>

<h4>Protected Facts Preservation Comparison</h4>

<div style={{ width: '100%', height: 300 }}>
  <ResponsiveContainer width="100%" height="100%">
    <BarChart
      data={experimentResults.map(item => ({
        retention: `${item.retention}%`,
        preservation: Number(item.preservationRate.toFixed(1))
      }))}
    >
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="retention" />
      <YAxis domain={[0, 100]} />
      <Tooltip formatter={(value) => `${value}%`} />
      <Bar
        dataKey="preservation"
        name="Facts Preservation"
        fill="#16a34a"
      />
    </BarChart>
  </ResponsiveContainer>
</div>
                  Note: Combined Evaluation Score is a custom weighted metric,
                  not a standardized scientific benchmark.
                </p>
              </div>
            )}

            {message && <p className="message">{message}</p>}
          </section>
        )}

        {/* DASHBOARD AND COMPRESSION PAGES */}

        {activePage !== 'Experiments' && activePage !== 'About Project' && (
          <>
            <section className="welcome">
              <h2>Welcome to ContextLab 👋</h2>
              <p>
                Reduce unnecessary context while preserving important information
                for efficient AI systems.
              </p>
            </section>

            <section className="stats">
              <div className="stat-card">
                <p>Original Words</p>
                <h2>{result ? result.originalWords : tokenCount}</h2>
              </div>

              <div className="stat-card">
                <p>Compressed Words</p>
                <h2>{result ? result.compressedWords : '—'}</h2>
              </div>

              <div className="stat-card">
                <p>Word Reduction</p>
                <h2>{result ? `${result.reduction}%` : '—'}</h2>
              </div>

              <div className="stat-card">
                <p>Token Reduction</p>
                <h2>
                  {result && result.originalTokens > 0
                    ? `${(
                        ((result.originalTokens - result.compressedTokens) /
                          result.originalTokens) * 100
                      ).toFixed(1)}%`
                    : '—'}
                </h2>
              </div>

              <div className="stat-card">
                <p>Original Tokens</p>
                <h2>{result ? result.originalTokens : '—'}</h2>
              </div>

              <div className="stat-card">
                <p>Compressed Tokens</p>
                <h2>{result ? result.compressedTokens : '—'}</h2>
              </div>
            </section>

            <section className="workspace">
              <h2>Context Input</h2>
              <p>Paste your conversation or AI context below.</p>
              {activePage === 'Compression' && (
  <div className="retention-control">
    <label htmlFor="retention-select">Target Retention</label>

    <select
      id="retention-select"
      value={retention}
      onChange={(e) => {
        setRetention(Number(e.target.value))
        setResult(null)
        setMessage('')
      }}
    >
      <option value={0.4}>40%</option>
      <option value={0.6}>60%</option>
      <option value={0.8}>80%</option>
    </select>
  </div>
)}

              <textarea
                value={context}
                onChange={(e) => {
                  setContext(e.target.value)
                  setResult(null)
                  setMessage('')
                }}
                placeholder="Paste your long conversation or context here..."
              />

              <div className="input-footer">
                <span>{tokenCount} approximate words</span>

                <button onClick={() => {
                  setContext('')
                  setResult(null)
                  setMessage('')
                }}>
                  Clear
                </button>
              </div>

              <button className="compress-btn" onClick={handleCompress}>
                Compress Context
              </button>

              {result && (
                <div className="result-box">
                  <h2>Compressed Context</h2>

                  <textarea
                    value={result.compressedText}
                    readOnly
                  />

                  <div className="protected-facts">
                    <h3>Protected Facts</h3>
                    <p>
                      {result.protectedFacts.length > 0
                        ? result.protectedFacts.join(', ')
                        : 'No protected facts detected'}
                    </p>
                  </div>

                  <div className="result-stats">
                    <p>Original words: {result.originalWords}</p>
                    <p>Compressed words: {result.compressedWords}</p>
                    <p>Word reduction: {result.reduction}%</p>
                    <p>Original tokens: {result.originalTokens}</p>
                    <p>Compressed tokens: {result.compressedTokens}</p>
                  </div>
                </div>
              )}

              {message && <p className="message">{message}</p>}
            </section>
          </>
        )}

        {/* ABOUT PROJECT PAGE */}

        {activePage === 'About Project' && (
          <section className="workspace">
            <h2>About ContextLab</h2>
            <p>
              ContextLab is a research prototype for reducing unnecessary
              information in AI context while attempting to preserve important facts.
            </p>

            <h3>Project Technologies</h3>
            <p>React, JavaScript, Vite, and js-tiktoken.</p>

            <h3>Current Method</h3>
            <p>
              The current prototype uses an extractive, heuristic-based
              compression method and a tokenizer-based token count.
            </p>

            <h3>Research Goal</h3>
            <p>
              Explore efficient context compression for long conversations
              and agentic AI systems.
            </p>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
