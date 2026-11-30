// Message shown while a section's data is loading, or when it failed to load
// (Sarah). Same look as the loading / error messages on the detail pages.
//
//   <LoadStatus loading={loading} error={error} onRetry={reload} what="trails" />
//
// Shows nothing when the data is loaded and there is no error.
export default function LoadStatus({ loading, error, onRetry, what }) {
  if (error) {
    return (
      <p role="alert" className="prose-measure py-6 opacity-80">
        Couldn’t load the {what}: {error}{' '}
        <button
          type="button"
          onClick={onRetry}
          className="font-semibold underline decoration-1 underline-offset-4 hover:text-brand dark:hover:text-ember"
        >
          Try again
        </button>
      </p>
    )
  }

  if (loading) {
    return (
      <p className="label-map py-6" role="status" aria-busy="true">
        Loading {what}…
      </p>
    )
  }

  return null
}
