/** The attributes that make an element the panel of the `Tabs` with this `name`. */
export const tabPanel = (name: string, selected: string) => ({
  role: 'tabpanel',
  id: `${name}-panel`,
  'aria-labelledby': `${name}-tab-${selected}`,
});
