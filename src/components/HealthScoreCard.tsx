import type { HealthScore } from '@/lib/types'

interface Props {
  health: HealthScore
  compact?: boolean
}

export default function HealthScoreCard({ health, compact = false }: Props) {
  return (
    <section className="card">
      <div className="section-title">
        <h2>Kesehatan Keuangan</h2>
        <span className="badge soft">0–100</span>
      </div>

      <div className="health-hero">
        <div className="score-circle" style={{ background: health.color }}>
          {health.score}
        </div>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: health.color }}>
            {health.status}
          </div>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>
            {health.recommendation}
          </p>
        </div>
      </div>

      {!compact && (
        <div className="health-components">
          {health.components.map((component) => (
            <div className="health-component" key={component.label}>
              <strong>{component.label}</strong>
              <div>
                <div className="progress">
                  <div
                    className="progress-bar"
                    style={{
                      width: `${(component.score / component.max) * 100}%`,
                      background: health.color,
                    }}
                  />
                </div>
                <small>{component.detail}</small>
              </div>
              <span>
                <strong>{component.score}</strong>/{component.max}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
