import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export default function HomePage() {
  const { t } = useTranslation()

  return (
    <div className="page">
      <div className="page-head">
        <div className="page-head-text">
          <h1 className="t-h1">{t('home.title')}</h1>
          <p className="t-2">{t('home.text')}</p>
        </div>
        <Link className="btn btn-primary" to="/workflows/new">
          <span className="i i-plus" aria-hidden="true" />
          {t('home.new')}
        </Link>
      </div>
    </div>
  )
}
