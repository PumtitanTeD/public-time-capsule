import { Route, Routes } from 'react-router-dom'
import { SiteLayout } from './SiteLayout'
import { HomePage } from '../features/home/HomePage'
import { ExplorePage } from '../features/explore/ExplorePage'
import { TimelinePage } from '../features/timeline/TimelinePage'
import { RandomPage } from '../features/random/RandomPage'
import { CapsulePage } from '../features/story/CapsulePage'
import { SeriesIndexPage } from '../features/series/SeriesIndexPage'
import { SeriesPage } from '../features/series/SeriesPage'
import { ProfilePage } from '../features/profile/ProfilePage'
import { CreatePage } from '../features/creator/CreatePage'
import { DraftsPage } from '../features/creator/DraftsPage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { AboutPage } from '../features/about/AboutPage'
import { LoginPage } from '../features/auth/LoginPage'
import { SignUpPage } from '../features/auth/SignUpPage'
import { NotFoundPage } from '../features/about/NotFoundPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="explore" element={<ExplorePage />} />
        <Route path="timeline" element={<TimelinePage />} />
        <Route path="random" element={<RandomPage />} />
        <Route path="capsule/:capsuleId" element={<CapsulePage />} />
        <Route path="series" element={<SeriesIndexPage />} />
        <Route path="series/:seriesId" element={<SeriesPage />} />
        <Route path="u/:handle" element={<ProfilePage />} />
        <Route path="create" element={<CreatePage />} />
        <Route path="create/:draftId" element={<CreatePage />} />
        <Route path="drafts" element={<DraftsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="signup" element={<SignUpPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
