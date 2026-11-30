import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useApi } from '../api/useApi'
import { useHikes } from '../context/HikesContext'
import LoadStatus from '../components/LoadStatus'
import Fact from '../components/Fact'
import JoinPanel from '../components/JoinPanel'
import { formatDate, formatDuration } from '../utils/format'

export default function GroupHikeDetail() {
  const { hikeId } = useParams()
  const { hikes, loading, error, loadHikes, joinedIds, joinHike, leaveHike, deleteHike, canEdit } = useHikes()
  const navigate = useNavigate()
  // While a join/leave request is running, and the error it returned (if any)
  const [busy, setBusy] = useState(false)
  const [joinError, setJoinError] = useState('')
  // While the organizer's delete request is running, and its error (if any)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  // Set by the Organize/Edit form after saving: 'created' or 'updated'
  const saved = useLocation().state?.saved
  const hike = hikes.find((item) => item.id === hikeId)
  // The hike's trail (photo, name, difficulty) comes from the API
  const trailsRequest = useApi('/api/trails')
  const trail = hike && trailsRequest.data?.find((item) => item.id === hike.trailId)

  // Organizer only: asks for confirmation, deletes, then goes to the trail page
  async function handleDelete() {
    if (!window.confirm(`Delete "${hike.title}"? Everyone who joined will lose their spot.`)) return
    setDeleting(true)
    setDeleteError('')
    const { error: message } = await deleteHike(hike.id)
    if (message) {
      setDeleteError(message)
      setDeleting(false)
      return
    }
    navigate(`/trails/${hike.trailId}`)
  }

  // Sends a join or leave request and shows its error, if any
  async function handleJoin(action) {
    setBusy(true)
    setJoinError('')
    setJoinError(await action(hike.id))
    setBusy(false)
  }

  if (loading) {
    return (
      <section className="py-20" aria-busy="true">
        <p className="label-map">Loading hike…</p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="py-20">
        <h1 className="display-lg">Couldn’t load this hike</h1>
        <p role="alert" className="prose-measure mt-3 opacity-80">{error}</p>
        <button type="button" onClick={loadHikes} className="btn btn-primary mt-7">
          Try again
        </button>
      </section>
    )
  }

  // The hike exists, but its trail is still loading (or failed to load)
  if (hike && !trailsRequest.data) {
    return (
      <section className="py-20">
        <LoadStatus
          loading={trailsRequest.loading}
          error={trailsRequest.error}
          onRetry={trailsRequest.reload}
          what="hike"
        />
      </section>
    )
  }

  if (!hike || !trail) {
    return (
      <section className="py-20">
        <h1 className="display-lg">Group hike not found</h1>
        <p className="prose-measure mt-3 opacity-80">
          This hike doesn’t exist, or it may have been cancelled.
        </p>
        <Link to="/trails" className="btn btn-primary mt-7">
          Browse trails
        </Link>
      </section>
    )
  }

  return (
    <article className="pt-8">
      <Link
        to={`/trails/${trail.id}`}
        className="label-map hover:text-brand hover:underline hover:underline-offset-4 dark:hover:text-ember"
      >
        ← Back to {trail.name}
      </Link>

      {saved && (
        <p role="status" className="mt-4 border-l-2 border-olive bg-olive/10 px-4 py-3 text-sm font-semibold dark:border-limestone">
          {saved === 'created' ? 'Your hike is published. Share this page so people can join.' : 'Your changes are saved.'}
        </p>
      )}

      <header className="mt-5 grid gap-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-12">
        <div className="photo aspect-[4/3] w-full md:order-2">
          <img src={trail.cover.src} alt={trail.cover.alt} className="h-full w-full object-cover" />
        </div>
        <div>
          <p className="tabular label-map">{formatDate(hike.date, { weekday: true })}</p>
          <h1 className="display-lg mt-1.5">{hike.title}</h1>
          <p className="prose-measure mt-4 text-lg opacity-85">
            A group hike on the{' '}
            <Link
              to={`/trails/${trail.id}`}
              className="font-semibold underline decoration-1 underline-offset-4 hover:text-brand dark:hover:text-ember"
            >
              {trail.name}
            </Link>{' '}
            trail, led by {hike.guide}.
          </p>
        </div>
      </header>

      <div className="mt-14 grid gap-10 md:grid-cols-[minmax(0,1fr)_19rem] md:items-start">
        <div>
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className="display-md">
              About this hike
            </h2>
            <p className="prose-measure mt-3 opacity-85">{hike.description}</p>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-ink/15 pt-5 sm:grid-cols-3 dark:border-stone/20">
              <Fact label="Starts at" value={hike.startTime} />
              <Fact label="Duration" value={formatDuration(hike.durationHours)} />
              <Fact label="Guide" value={hike.guide} />
              <Fact label="Meeting point" value={hike.meetingPoint} />
              <Fact label="Difficulty" value={trail.difficulty} />
              <Fact label="Distance" value={`${trail.distanceKm} km`} />
            </dl>
          </section>

          <section aria-labelledby="bring-heading" className="mt-10">
            <h2 id="bring-heading" className="display-md">
              What to bring
            </h2>
            <ul className="mt-4 space-y-2">
              {hike.whatToBring.map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden="true" className="mt-2.5 h-px w-4 shrink-0 bg-current opacity-40" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          {/* Only the hike's organizer sees the edit and delete links
              (the server also refuses anyone else) */}
          {canEdit(hike) && (
            <div className="mt-10">
              <p className="label-map">
                You organized this hike.{' '}
                <Link
                  to={`/group-hikes/${hike.id}/edit`}
                  className="font-semibold underline decoration-1 underline-offset-4 hover:text-brand dark:hover:text-ember"
                >
                  Edit hike details
                </Link>
                {' · '}
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="font-semibold underline decoration-1 underline-offset-4 hover:text-brand disabled:opacity-60 dark:hover:text-ember"
                >
                  {deleting ? 'Deleting…' : 'Delete hike'}
                </button>
              </p>
              {deleteError && (
                <p role="alert" className="mt-2 text-sm font-semibold text-brand dark:text-ember">
                  {deleteError}
                </p>
              )}
            </div>
          )}
        </div>

        <JoinPanel
          hike={hike}
          isJoined={joinedIds.includes(hike.id)}
          busy={busy}
          error={joinError}
          onJoin={() => handleJoin(joinHike)}
          onLeave={() => handleJoin(leaveHike)}
        />
      </div>
    </article>
  )
}
