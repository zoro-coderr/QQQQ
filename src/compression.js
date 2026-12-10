
const STOP_WORDS = new Set([
  'the', 'is', 'am', 'are', 'was', 'were', 'a', 'an',
  'and', 'or', 'but', 'to', 'of', 'in', 'on', 'for',
  'with', 'he', 'she', 'it', 'they', 'his', 'her',
  'this', 'that', 'while', 'as', 'by', 'be', 'from',
  'has', 'have', 'had', 'their'
])

// Check whether a protected fact exists in a sentence
function factExists(sentence, fact) {
  const escaped = fact.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  const isNumber = /^\d[\d,.]*%?$/.test(fact)

  const regex = isNumber
    ? new RegExp(`(?<![\\d.,])${escaped}(?!\\d)(?![.,]\\d)`)
    : new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i')

  return regex.test(sentence)
}

function findProtectedFacts(text) {
  const facts = new Set()

  // Detect numbers, decimals, percentages and comma-separated values
  const numbers = text.match(
    /\b\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|\b\d+(?:\.\d+)?%?\b/g
  ) || []

  numbers.forEach(item => facts.add(item))

  // Detect predefined technical terms
  const technicalTerms = [
    'Java', 'Python', 'React', 'Spring Boot',
    'MySQL', 'JavaScript', 'AI', 'API',
    'ContextLab', 'DSA', 'FastAPI', 'Vite',
    'Node.js', 'HTML', 'CSS', 'SQL',
    'MongoDB', 'Firebase', 'Docker'
  ]

  technicalTerms.forEach(term => {
    const escapedTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`\\b${escapedTerm}\\b`, 'i')

    if (regex.test(text)) {
      const match = text.match(regex)
      if (match) facts.add(match[0])
    }
  })

  // Automatically detect uppercase abbreviations
  const abbreviations = text.match(/\b[A-Z]{2,}\b/g) || []
  abbreviations.forEach(item => facts.add(item))

  // Automatically detect CamelCase identifiers
  const camelCaseTerms =
    text.match(/\b[A-Z][a-z]+(?:[A-Z][a-z0-9]+)+\b/g) || []

  camelCaseTerms.forEach(item => facts.add(item))

  return [...facts]
}

// Split sentences into meaningful clauses
function splitIntoClauses(sentence) {
  return sentence
    .split(/,\s+|\s+but\s+|\s+while\s+|\s+although\s+/i)
    .map(clause => clause.trim())
    .filter(clause => clause.split(/\s+/).length >= 3)
}

export function compressContext(text, retention = 0.6) {
  const cleanText = text.trim()

 const sentences = cleanText
  .split(/(?<=[.!?])\s+/)
  .map(sentence => sentence.trim())
  .filter(Boolean)
  .flatMap(sentence => splitIntoClauses(sentence))

  const originalWords = cleanText
    ? cleanText.split(/\s+/).filter(Boolean).length
    : 0

  const protectedFacts = findProtectedFacts(cleanText)

  if (!sentences.length) {
    return {
      compressedText: '',
      originalWords: 0,
      compressedWords: 0,
      reduction: 0,
      protectedFacts
    }
  }

  if (sentences.length === 1) {
    return {
      compressedText: cleanText,
      originalWords,
      compressedWords: originalWords,
      reduction: 0,
      protectedFacts
    }
  }

  const safeRetention = Math.min(1, Math.max(0.1, retention))
  const targetWords = Math.max(
    1,
    Math.floor(originalWords * safeRetention)
  )

  const words = cleanText.toLowerCase().match(/\b[a-z0-9]+\b/g) || []
  const frequency = {}

  words.forEach(word => {
    if (!STOP_WORDS.has(word)) {
      frequency[word] = (frequency[word] || 0) + 1
    }
  })

  const ranked = sentences.map((sentence, index) => {
    const terms = sentence.toLowerCase().match(/\b[a-z0-9]+\b/g) || []

    let score = terms.reduce((total, word) => {
      if (STOP_WORDS.has(word)) return total
      return total + Math.log1p(frequency[word] || 0)
    }, 0)

    const matchedFacts = protectedFacts.filter(fact =>
      factExists(sentence, fact)
    )

    if (matchedFacts.length > 0) {
      score += matchedFacts.length * 5
    }

    return {
      sentence,
      index,
      score: score / Math.sqrt(Math.max(terms.length, 1)),
      wordCount: sentence.split(/\s+/).filter(Boolean).length,
      hasProtectedFact: matchedFacts.length > 0
    }
  })

  // Rank important sentences first
  ranked.sort((a, b) => {
    if (a.hasProtectedFact !== b.hasProtectedFact) {
      return Number(b.hasProtectedFact) - Number(a.hasProtectedFact)
    }

    return b.score - a.score
  })

  const selected = []
  let usedWords = 0
  const remainingFacts = new Set(protectedFacts)
  const selectedIndices = new Set()

  // Greedily select sentences that preserve the most new facts
  while (true) {
    let bestItem = null
    let bestScore = -1

    for (const item of ranked) {
      if (selectedIndices.has(item.index)) continue

      if (usedWords + item.wordCount > targetWords) continue

      const matchedFacts = protectedFacts.filter(fact =>
        remainingFacts.has(fact) &&
        factExists(item.sentence, fact)
      )

      const factScore = matchedFacts.length * 10
      const totalScore = factScore + item.score

      if (totalScore > bestScore) {
        bestScore = totalScore
        bestItem = {
          ...item,
          matchedFacts
        }
      }
    }

    if (!bestItem) break

    selected.push(bestItem)
    selectedIndices.add(bestItem.index)
    usedWords += bestItem.wordCount

    bestItem.matchedFacts.forEach(fact => {
      remainingFacts.delete(fact)
    })
  }

   // Fallback: select the best sentence if none fits the budget
  if (selected.length === 0) {
    const bestItem = ranked[0]

    if (bestItem) {
      selected.push(bestItem)
      selectedIndices.add(bestItem.index)
      usedWords += bestItem.wordCount
    }
  }

  // Try to preserve remaining protected facts
  // even if the target word budget needs to be exceeded
  for (const fact of remainingFacts) {
    const factSentence = sentences.find((sentence, index) =>
      !selectedIndices.has(index) && factExists(sentence, fact)
    )

    if (factSentence) {
      const index = sentences.indexOf(factSentence)

      selected.push({
        sentence: factSentence,
        index
      })

      selectedIndices.add(index)
    }
  }

  // Restore original sentence order
  selected.sort((a, b) => a.index - b.index)

  const compressedText = selected
    .map(item => item.sentence)
    .join(' ')

  const compressedWords = compressedText
    .split(/\s+/)
    .filter(Boolean).length

  const reduction = originalWords > 0
    ? ((originalWords - compressedWords) / originalWords) * 100
    : 0

  return {
    compressedText,
    originalWords,
    compressedWords,
    reduction: Number(reduction.toFixed(1)),
    protectedFacts
  }
}

export function truncateContext(text, retention = 0.6) {
  const cleanText = text.trim()

  if (!cleanText) {
    return ''
  }

  const safeRetention = Math.min(1, Math.max(0.1, retention))

  const words = cleanText.split(/\s+/)

  const targetWords = Math.max(
    1,
    Math.floor(words.length * safeRetention)
  )

  return words.slice(0, targetWords).join(' ')
}
