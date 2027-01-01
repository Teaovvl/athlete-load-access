/** Public API of the athletes feature. */
export { AthleteHeaderContainer } from './containers/AthleteHeaderContainer';
export { AthleteOverviewContainer } from './containers/AthleteOverviewContainer';
export { AthleteProfileContainer } from './containers/AthleteProfileContainer';
export { AthleteSearchContainer } from './containers/AthleteSearchContainer';
export { useAthleteDetailData } from './hooks/useAthleteDetail';
export { useAthletes } from './hooks/useAthletes';
export {
  default as athleteDetailReducer,
  fetchAthleteDetail,
  invalidateAthleteDetails,
} from './model/athleteDetailSlice';
export {
  default as athleteSearchReducer,
  initialSearchState,
  invalidateSearchCache,
  searchAthletes,
  type AthleteSearchState,
} from './model/athleteSearchSlice';
export { queryKey, type AthleteQuery } from './lib/searchQuery';
export {
  default as athletesReducer,
  fetchAthletes,
  selectAllAthletes,
  selectAthleteById,
  selectAthleteNames,
} from './model/athletesSlice';
