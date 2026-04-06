"use client"
import { useMemo, useRef, useState } from "react"
import FloatingSymbols from "./components/FloatingSymbols"
import { sampleDataset } from "./data/sampleDataset"

interface Resume {
  name: string
  content: string
}

interface MatchResult {
  name: string
  score: number
}

const API_BASE_URL = "http://localhost:5001"

function App() {
  const [jobDescription, setJobDescription] = useState("")
  const [resumes, setResumes] = useState<Resume[]>([])
  const [results, setResults] = useState<MatchResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingSample, setIsLoadingSample] = useState(false)
  const [error, setError] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  const topScore = results[0]?.score ?? 0
  const averageScore = useMemo(() => {
    if (results.length === 0) return 0
    const total = results.reduce((sum, result) => sum + result.score, 0)
    return total / results.length
  }, [results])
  const highConfidenceMatches = results.filter((result) => result.score >= 0.7).length

  const readFilesToText = async (files: FileList): Promise<Resume[]> => {
    const parsedResumes: Resume[] = []
    const errors: string[] = []

    for (let i = 0; i < files.length; i += 1) {
      const file = files[i]
      if (!file.name.toLowerCase().endsWith(".txt")) {
        errors.push(`"${file.name}" is not a .txt file.`)
        continue
      }

      try {
        const content = await file.text()
        if (!content.trim()) {
          errors.push(`"${file.name}" is empty.`)
          continue
        }

        parsedResumes.push({
          name: file.name.replace(/\.txt$/i, ""),
          content,
        })
      } catch {
        errors.push(`Could not read "${file.name}".`)
      }
    }

    if (errors.length > 0) {
      setError(errors.join(" "))
    }

    return parsedResumes
  }

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || files.length === 0) return

    const uploaded = await readFilesToText(files)
    if (uploaded.length > 0) {
      setResumes((prev) => [...prev, ...uploaded])
      setError("")
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const loadSampleData = async () => {
    setIsLoadingSample(true)
    setError("")
    setResults([])

    try {
      const response = await fetch(`${API_BASE_URL}/dataset/sample`)
      if (response.ok) {
        const data = await response.json()
        setJobDescription(data.job_description ?? sampleDataset.job_description)
        setResumes(data.resumes ?? sampleDataset.resumes)
      } else {
        setJobDescription(sampleDataset.job_description)
        setResumes(sampleDataset.resumes)
      }
    } catch {
      setJobDescription(sampleDataset.job_description)
      setResumes(sampleDataset.resumes)
    } finally {
      setIsLoadingSample(false)
    }
  }

  const clearWorkspace = () => {
    setJobDescription("")
    setResumes([])
    setResults([])
    setError("")
  }

  const handleRemoveResume = (index: number) => {
    setResumes((prev) => prev.filter((_, currentIndex) => currentIndex !== index))
  }

  const matchResumes = async () => {
    if (!jobDescription.trim()) {
      setError("Please enter a job description.")
      return
    }
    if (resumes.length === 0) {
      setError("Please upload at least one resume.")
      return
    }

    setIsLoading(true)
    setError("")
    setResults([])

    try {
      const payload = {
        resumes,
        job_description: jobDescription.trim(),
      }

      const response = await fetch(`${API_BASE_URL}/match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `Request failed (${response.status}).`)
      }

      const data = await response.json()
      if (!Array.isArray(data.results)) {
        throw new Error("Invalid response format from backend.")
      }
      setResults(data.results)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not complete matching."
      setError(message)
      setResults([])
    } finally {
      setIsLoading(false)
    }
  }

  const formatPercent = (score: number) => `${(score * 100).toFixed(2)}%`

  const getProgressColor = (score: number) => {
    if (score >= 0.7) return "from-emerald-400 to-green-500"
    if (score >= 0.5) return "from-yellow-400 to-amber-500"
    return "from-rose-400 to-red-500"
  }

  return (
    <div className="min-h-screen text-gray-100 relative">
      <FloatingSymbols />
      <main className="container mx-auto max-w-7xl px-4 py-8 relative z-10">
        <header className="mb-6">
          <h1 className="font-display text-4xl md:text-5xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent tracking-tight">
            Smart Resume Matching Dashboard
          </h1>
          <p className="text-gray-400 mt-2">
            Upload resumes, compare against a role, and review ranked relevance in one place.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={loadSampleData}
              disabled={isLoadingSample}
              className="rounded-lg border border-blue-400/40 bg-blue-500/10 px-4 py-2 text-sm font-semibold text-blue-200 hover:bg-blue-500/20 disabled:opacity-50"
            >
              {isLoadingSample ? "Loading sample..." : "Load Sample Dataset"}
            </button>
            <button
              onClick={clearWorkspace}
              className="rounded-lg border border-gray-600 px-4 py-2 text-sm font-semibold text-gray-300 hover:bg-gray-800"
            >
              Clear Workspace
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="glass-card p-4">
            <p className="text-xs uppercase tracking-wide text-gray-400">Resumes Loaded</p>
            <p className="text-2xl font-bold mt-1">{resumes.length}</p>
          </div>
          <div className="glass-card p-4">
            <p className="text-xs uppercase tracking-wide text-gray-400">Top Match</p>
            <p className="text-2xl font-bold mt-1">{formatPercent(topScore)}</p>
          </div>
          <div className="glass-card p-4">
            <p className="text-xs uppercase tracking-wide text-gray-400">Avg / High Confidence</p>
            <p className="text-2xl font-bold mt-1">
              {formatPercent(averageScore)} / {highConfidenceMatches}
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="space-y-5">
            <div className="glass-card p-5">
              <label htmlFor="job-description" className="block text-sm font-semibold mb-2 text-gray-300">
                Job Description
              </label>
              <textarea
                id="job-description"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste or load a job description..."
                className="h-56 w-full rounded-lg border border-gray-600 bg-gray-800 px-4 py-3 text-gray-100 placeholder-gray-400 focus:border-blue-500 focus:outline-none"
              />
              <p className="text-xs text-gray-500 mt-2">{jobDescription.length} characters</p>
            </div>

            <div className="glass-card p-5">
              <label htmlFor="resume-upload" className="block text-sm font-semibold mb-3 text-gray-300">
                Resume Files (.txt)
              </label>
              <input
                ref={fileInputRef}
                id="resume-upload"
                type="file"
                accept=".txt"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
              <label
                htmlFor="resume-upload"
                className="block cursor-pointer rounded-lg border-2 border-dashed border-gray-600 bg-gray-800/60 p-5 text-center text-sm text-gray-300 hover:border-blue-500/70"
              >
                Click to upload one or more resume text files
              </label>

              <div className="mt-4 space-y-2 max-h-52 overflow-y-auto">
                {resumes.length === 0 ? (
                  <p className="text-sm text-gray-500">No resumes loaded yet.</p>
                ) : (
                  resumes.map((resume, index) => (
                    <div key={`${resume.name}-${index}`} className="rounded-lg bg-gray-800 px-3 py-2 flex items-center justify-between">
                      <span className="truncate text-sm">{resume.name}</span>
                      <button onClick={() => handleRemoveResume(index)} className="text-xs text-rose-300 hover:text-rose-200">
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <button
              onClick={matchResumes}
              disabled={isLoading}
              className="w-full rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-3 font-semibold text-white hover:from-blue-700 hover:to-purple-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? "Matching..." : "Run Matching"}
            </button>
          </div>

          <div className="glass-card p-5">
            <h2 className="font-display text-2xl font-bold mb-4">Ranking Results</h2>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-500/50 bg-rose-900/20 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}

            {results.length === 0 && !isLoading ? (
              <div className="rounded-lg border border-gray-700 bg-gray-800/40 p-8 text-center text-gray-500">
                Run matching to see ranked candidates.
              </div>
            ) : (
              <div className="space-y-3">
                {results.map((result, index) => (
                  <article key={`${result.name}-${index}`} className="rounded-lg border border-gray-700 bg-gray-800/50 px-4 py-3">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-7 w-7 rounded-full bg-blue-500/30 text-blue-200 flex items-center justify-center text-xs font-bold">
                          #{index + 1}
                        </span>
                        <h3 className="truncate font-semibold">{result.name}</h3>
                      </div>
                      <span className="text-sm font-semibold text-blue-200">{formatPercent(result.score)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${getProgressColor(result.score)}`}
                        style={{ width: `${result.score * 100}%` }}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
