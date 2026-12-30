import { getI18nText } from '../utils/user';
import type { DepartmentInfo } from '@lark-apaas/client-toolkit/tools/services';

import type { Department } from './types';

export function getDepartmentDisplayName(name: DepartmentInfo['name']): string {
  return getI18nText(name);
}

export function departmentInfoToDepartment(
  departmentInfo: DepartmentInfo,
): Department {
  return {
    id: departmentInfo.departmentID,
    name: getDepartmentDisplayName(departmentInfo.name),
    raw: departmentInfo,
  };
}
