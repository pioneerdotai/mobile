import { rightHeaderButton } from '@/components/navigation/header-buttons';
import { InboxButton } from '@/components/buttons/inbox';

export const useThreadsFolderScreen = () => ({
    name: 'threads/[folderId]',
    options: {
        ...rightHeaderButton(<InboxButton />),
        title: '',
    },
});
