import type { ThemeConfig } from 'antd';
import theme from './theme.json';

export const themeConfig: ThemeConfig = {
  token: {
    colorPrimary: theme.token.colorPrimary,
    borderRadius: theme.token.borderRadius,
    fontFamily: theme.token.fontFamily,
    fontSize: theme.token.fontSize,
    lineHeight: theme.token.lineHeight,
    // Add other tokens here
  },
  components: {
    Button: {
      colorPrimary: theme.token.colorPrimary,
      algorithm: true, // Enable derivative algorithm
      borderRadius: theme.token.borderRadius,
      controlHeight: 40,
    },
    Input: {
      colorPrimary: theme.token.colorPrimary,
      borderRadius: theme.token.borderRadius,
      controlHeight: 40,
    },
    Card: {
      borderRadiusLG: theme.token.borderRadius * 2, // 12px
    },
    Layout: {
      colorBgHeader: '#ffffff',
      colorBgBody: '#f0f2f5',
    },
    Modal: {
      borderRadiusLG: theme.token.borderRadius * 2,
    },
    Typography: {
      fontWeightStrong: 600,
    }
  },
};
