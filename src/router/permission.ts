import type { ConfigManager } from '../config/manager.js'

export interface PermissionContext {
  userId: string | number
  groupId?: string | number
  isAdmin: boolean
  isAllowed: boolean
}

export function checkPermission(
  config: ConfigManager,
  userId: string | number,
  groupId?: string | number
): PermissionContext {
  const isAdmin = config.isAdmin(String(userId))
  
  if (isAdmin) {
    return {
      userId,
      groupId,
      isAdmin: true,
      isAllowed: true
    }
  }

  if (groupId !== undefined) {
    const isGroupAllowed = config.isGroupAllowed(String(groupId))
    return {
      userId,
      groupId,
      isAdmin: false,
      isAllowed: isGroupAllowed
    }
  }

  const isUserAllowed = config.isUserAllowed(String(userId))
  return {
    userId,
    groupId,
    isAdmin: false,
    isAllowed: isUserAllowed
  }
}
