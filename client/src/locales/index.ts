import { createI18n, readSettings } from '@lark-apaas/miaoda-common-settings';
import messages from './messages.json';

export const getAppLocale = () => readSettings('locale');
export const { t } = createI18n(messages, { locale: getAppLocale });
