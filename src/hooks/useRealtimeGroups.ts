import { useEffect } from 'react';
import { useGroups } from '../context/GroupsContext';

export function useRealtimeGroups(activeGroupId?: string) {
  const {
    groups,
    notifications,
    unreadTotal,
    loadingGroups,
    reloadGroups,
    setActiveGroupId,
  } = useGroups();

  useEffect(() => {
    setActiveGroupId(activeGroupId);
  }, [activeGroupId, setActiveGroupId]);

  return {
    groups,
    notifications,
    unreadTotal,
    loadingGroups,
    reloadGroups,
  };
}
