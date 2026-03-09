import type { ConfigManager } from '../config/manager.js'

export interface PermissionContext {
  userId: number
  groupId?: number
  isAdmin: boolean
  isAllowed: boolean
}

export function checkPermission(
  config: ConfigManager,
  userId: number,
  groupId?: number
): PermissionContext {
  const isAdmin = config.isAdmin(userId)
  
  if (isAdmin) {
    return {
      userId,
      groupId,
      isAdmin: true,
      isAllowed: true
    }
  }

  if (groupId !== undefined) {
    const isGroupAllowed = config.isGroupAllowed(groupId)
    return {
      userId,
      groupId,
      isAdmin: false,
      isAllowed: isGroupAllowed
    }
  }

  const isUserAllowed = config.isUserAllowed(userId)
  return {
    userId,
    groupId,
    isAdmin: false,
    isAllowed: isUserAllowed
  }
}
