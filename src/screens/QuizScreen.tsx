import React, { useMemo, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { RemoteQuizGroupKey } from '../types';

interface QuizOption {
  id: string;
  title: string;
  desc?: string;
  iconName: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  svgIcon?: {
    viewBox: string;
    width: number;
    height: number;
    d: string;
  };
}

export const QuizScreen: React.FC = () => {
  const { setCurrentScreen, updateUser, isAuthenticated, quizOptions } = useApp();
  const [step, setStep] = useState<number>(1);
  const [selectedSkinType, setSelectedSkinType] = useState<string>('');
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>([]);
  const [selectedSensitivity, setSelectedSensitivity] = useState<string>('');
  const [selectedLifestyles, setSelectedLifestyles] = useState<string[]>(['Ánh nắng']);
  const [selectedGoal, setSelectedGoal] = useState<string>('Da sạch mụn, đều màu');
  const [errorText, setErrorText] = useState<string>('');

  // 5 Step Questions synced 100% with Figma Frames & Admin Quiz Catalog
  const defaultSkinTypeOptions: QuizOption[] = [
    {
      id: 'oily',
      title: 'Da dầu',
      desc: 'Bóng dầu, lỗ chân lông to',
      iconName: 'water',
      iconBg: '#EFF6FF',
      iconColor: '#3B82F6',
      svgIcon: {
        viewBox: '0 0 15 20',
        width: 15,
        height: 20,
        d: 'M7.5 20C3.359 20 0 16.641 0 12.5C0 8.938 5.086 2.254 6.508 0.457C6.742 0.164 7.09 0 7.465 0H7.535C7.91 0 8.258 0.164 8.492 0.457C9.914 2.254 15 8.938 15 12.5C15 16.641 11.641 20 7.5 20ZM3.75 13.125C3.75 12.781 3.469 12.5 3.125 12.5C2.781 12.5 2.5 12.781 2.5 13.125C2.5 15.543 4.457 17.5 6.875 17.5C7.219 17.5 7.5 17.219 7.5 16.875C7.5 16.531 7.219 16.25 6.875 16.25C5.148 16.25 3.75 14.852 3.75 13.125Z',
      },
    },
    {
      id: 'dry',
      title: 'Da khô',
      desc: 'Căng rát, bong tróc',
      iconName: 'sunny',
      iconBg: '#FFF7ED',
      iconColor: '#F97316',
      svgIcon: {
        viewBox: '0 0 20 20',
        width: 20,
        height: 20,
        d: 'M14.123 0.048C14.318 0.13 14.458 0.306 14.498 0.513L15.275 4.728L19.49 5.501C19.697 5.541 19.873 5.681 19.955 5.876C20.037 6.072 20.013 6.294 19.892 6.47L17.458 10.001L19.892 13.529C20.013 13.705 20.037 13.927 19.955 14.123C19.873 14.318 19.697 14.458 19.49 14.498L15.275 15.275L14.498 19.49C14.458 19.697 14.318 19.873 14.123 19.955C13.927 20.037 13.705 20.013 13.529 19.892L10.001 17.458L6.474 19.892C6.298 20.013 6.076 20.037 5.88 19.955C5.685 19.873 5.544 19.697 5.505 19.49L4.728 15.275L0.513 14.498C0.306 14.458 0.13 14.318 0.048 14.123C-0.034 13.927 -0.01 13.705 0.111 13.529L2.544 10.001L0.111 6.474C-0.01 6.298 -0.034 6.076 0.048 5.88C0.13 5.685 0.306 5.544 0.513 5.505L4.728 4.728L5.505 0.513C5.544 0.306 5.685 0.13 5.88 0.048C6.076 -0.034 6.298 -0.01 6.474 0.111L10.001 2.544L13.529 0.111C13.705 -0.01 13.927 -0.034 14.123 0.048ZM6.251 10.001C6.251 9.007 6.647 8.053 7.35 7.35C8.053 6.647 9.007 6.251 10.001 6.251C10.996 6.251 11.95 6.647 12.653 7.35C13.356 8.053 13.751 9.007 13.751 10.001C13.751 10.996 13.356 11.95 12.653 12.653C11.95 13.356 10.996 13.751 10.001 13.751C9.007 13.751 8.053 13.356 7.35 12.653C6.647 11.95 6.251 10.996 6.251 10.001ZM15.001 10.001C15.001 8.675 14.475 7.404 13.537 6.466C12.599 5.528 11.328 5.001 10.001 5.001C8.675 5.001 7.404 5.528 6.466 6.466C5.528 7.404 5.001 8.675 5.001 10.001C5.001 11.328 5.528 12.599 6.466 13.537C7.404 14.475 8.675 15.001 10.001 15.001C11.328 15.001 12.599 14.475 13.537 13.537C14.475 12.599 15.001 11.328 15.001 10.001Z',
      },
    },
    {
      id: 'combination',
      title: 'Da hỗn hợp',
      desc: 'Vùng chữ T dầu, má khô',
      iconName: 'contrast',
      iconBg: '#FAF5FF',
      iconColor: '#A855F7',
      svgIcon: {
        viewBox: '0 0 20 20',
        width: 20,
        height: 20,
        d: 'M17.5 10C17.5 5.859 14.141 2.5 10 2.5V17.5C14.141 17.5 17.5 14.141 17.5 10ZM0 10C0 7.348 1.054 4.804 2.929 2.929C4.804 1.054 7.348 0 10 0C12.652 0 15.196 1.054 17.071 2.929C18.946 4.804 20 7.348 20 10C20 12.652 18.946 15.196 17.071 17.071C15.196 18.946 12.652 20 10 20C7.348 20 4.804 18.946 2.929 17.071C1.054 15.196 0 12.652 0 10Z',
      },
    },
    {
      id: 'sensitive',
      title: 'Da nhạy cảm',
      desc: 'Dễ kích ứng, mẫn cảm',
      iconName: 'warning',
      iconBg: '#FEF2F2',
      iconColor: '#EF4444',
      svgIcon: {
        viewBox: '0 0 20 17.5',
        width: 20,
        height: 17.5,
        d: 'M9.999 0C10.553 0 11.065 0.293 11.346 0.773L19.784 15.148C20.069 15.633 20.069 16.23 19.792 16.715C19.514 17.199 18.995 17.5 18.436 17.5H1.561C1.002 17.5 0.483 17.199 0.206 16.715C-0.072 16.23 -0.068 15.629 0.213 15.148L8.651 0.773C8.932 0.293 9.444 0 9.999 0ZM9.999 5C9.479 5 9.061 5.418 9.061 5.938V10.313C9.061 10.832 9.479 11.25 9.999 11.25C10.518 11.25 10.936 10.832 10.936 10.313V5.938C10.936 5.418 10.518 5 9.999 5ZM11.249 13.75C11.249 13.418 11.117 13.101 10.882 12.866C10.648 12.632 10.33 12.5 9.999 12.5C9.667 12.5 9.349 12.632 9.115 12.866C8.88 13.101 8.749 13.418 8.749 13.75C8.749 14.082 8.88 14.399 9.115 14.634C9.349 14.868 9.667 15 9.999 15C10.33 15 10.648 14.868 10.882 14.634C11.117 14.399 11.249 14.082 11.249 13.75Z',
      },
    },
    {
      id: 'normal',
      title: 'Da thường',
      desc: 'Cân bằng, ít vấn đề',
      iconName: 'checkmark-circle',
      iconBg: '#F0FDF4',
      iconColor: '#22C55E',
      svgIcon: {
        viewBox: '0 0 20 20',
        width: 20,
        height: 20,
        d: 'M10 20C12.652 20 15.196 18.946 17.071 17.071C18.946 15.196 20 12.652 20 10C20 7.348 18.946 4.804 17.071 2.929C15.196 1.054 12.652 0 10 0C7.348 0 4.804 1.054 2.929 2.929C1.054 4.804 0 7.348 0 10C0 12.652 1.054 15.196 2.929 17.071C4.804 18.946 7.348 20 10 20ZM14.414 8.164L9.414 13.164C9.047 13.531 8.453 13.531 8.09 13.164L5.59 10.664C5.223 10.297 5.223 9.703 5.59 9.34C5.957 8.977 6.551 8.973 6.914 9.34L8.75 11.176L13.086 6.836C13.453 6.469 14.047 6.469 14.41 6.836C14.773 7.203 14.777 7.797 14.41 8.16L14.414 8.164Z',
      },
    },
  ];

  const defaultConcernOptions: QuizOption[] = [
    {
      id: 'acne',
      title: 'Mụn',
      desc: 'Mụn viêm, đầu đen, sợi bã nhờn',
      iconName: 'water',
      iconBg: '#FEF2F2',
      iconColor: '#F87171',
      svgIcon: {
        viewBox: '0 0 13.5 18',
        width: 15,
        height: 20,
        d: 'M6.75 18C3.023 18 0 14.977 0 11.25C0 8.044 4.577 2.029 5.857 0.411C6.068 0.148 6.381 0 6.718 0H6.782C7.119 0 7.432 0.148 7.643 0.411C8.923 2.029 13.5 8.044 13.5 11.25C13.5 14.977 10.477 18 6.75 18ZM3.375 11.813C3.375 11.503 3.122 11.25 2.813 11.25C2.503 11.25 2.25 11.503 2.25 11.813C2.25 13.989 4.011 15.75 6.188 15.75C6.497 15.75 6.75 15.497 6.75 15.188C6.75 14.878 6.497 14.625 6.188 14.625C4.634 14.625 3.375 13.366 3.375 11.813Z',
      },
    },
    {
      id: 'wrinkles',
      title: 'Nếp nhăn',
      desc: 'Vết chân chim, rãnh cười',
      iconName: 'eye',
      iconBg: '#FFF7ED',
      iconColor: '#FB923C',
      svgIcon: {
        viewBox: '0 0 20.25 15.75',
        width: 21,
        height: 16.3,
        d: 'M10.124 0C7.283 0 5.009 1.294 3.353 2.834C1.708 4.359 0.607 6.188 0.087 7.443C-0.029 7.72 -0.029 8.03 0.087 8.307C0.607 9.563 1.708 11.391 3.353 12.916C5.009 14.456 7.283 15.75 10.124 15.75C12.965 15.75 15.239 14.456 16.895 12.916C18.541 11.387 19.641 9.563 20.165 8.307C20.281 8.03 20.281 7.72 20.165 7.443C19.641 6.188 18.541 4.359 16.895 2.834C15.239 1.294 12.965 0 10.124 0ZM5.062 7.875C5.062 6.532 5.595 5.245 6.544 4.295C7.494 3.346 8.781 2.813 10.124 2.813C11.467 2.813 12.754 3.346 13.704 4.295C14.653 5.245 15.187 6.532 15.187 7.875C15.187 9.218 14.653 10.505 13.704 11.455C12.754 12.404 11.467 12.938 10.124 12.938C8.781 12.938 7.494 12.404 6.544 11.455C5.595 10.505 5.062 9.218 5.062 7.875ZM10.124 5.625C10.124 6.866 9.115 7.875 7.874 7.875C7.625 7.875 7.385 7.833 7.16 7.759C6.967 7.696 6.742 7.815 6.749 8.019C6.76 8.262 6.795 8.504 6.862 8.747C7.343 10.547 9.196 11.616 10.996 11.134C12.796 10.652 13.865 8.8 13.383 7C12.993 5.541 11.703 4.56 10.268 4.5C10.064 4.493 9.945 4.714 10.008 4.911C10.082 5.136 10.124 5.375 10.124 5.625Z',
      },
    },
    {
      id: 'redness',
      title: 'Mẩn đỏ',
      desc: 'Dễ ửng đỏ, lộ mao mạch',
      iconName: 'heart',
      iconBg: '#FDF2F8',
      iconColor: '#F472B6',
      svgIcon: {
        viewBox: '0 0 18 15.39',
        width: 19,
        height: 16.3,
        d: 'M1.673 9.079L8.026 15.01C8.29 15.256 8.638 15.393 9 15.393C9.362 15.393 9.71 15.256 9.974 15.01L16.327 9.079C17.395 8.084 18 6.688 18 5.229V5.026C18 2.568 16.225 0.473 13.802 0.069C12.199 -0.199 10.568 0.325 9.422 1.471L9 1.893L8.578 1.471C7.432 0.325 5.801 -0.199 4.198 0.069C1.775 0.473 0 2.568 0 5.026V5.229C0 6.688 0.605 8.084 1.673 9.079Z',
      },
    },
    {
      id: 'pigment',
      title: 'Thâm nám',
      desc: 'Đốm nâu, tàn nhang, da sạm',
      iconName: 'sunny',
      iconBg: '#FEFCE8',
      iconColor: '#FACC15',
      svgIcon: {
        viewBox: '0 0 18 18',
        width: 20,
        height: 20,
        d: 'M12.71 0.043C12.886 0.117 13.013 0.276 13.048 0.462L13.747 4.255L17.541 4.951C17.727 4.986 17.885 5.113 17.959 5.289C18.033 5.465 18.012 5.665 17.903 5.823L15.713 9.001L17.903 12.176C18.012 12.334 18.033 12.535 17.959 12.71C17.885 12.886 17.727 13.013 17.541 13.048L13.747 13.747L13.048 17.541C13.013 17.727 12.886 17.885 12.71 17.959C12.535 18.033 12.334 18.012 12.176 17.903L9.001 15.713L5.827 17.903C5.668 18.012 5.468 18.033 5.292 17.959C5.117 17.885 4.99 17.727 4.955 17.541L4.255 13.747L0.462 13.048C0.276 13.013 0.117 12.886 0.043 12.71C-0.03 12.535 -0.009 12.334 0.1 12.176L2.29 9.001L0.1 5.827C-0.009 5.668 -0.03 5.468 0.043 5.292C0.117 5.117 0.276 4.99 0.462 4.955L4.255 4.255L4.955 0.462C4.99 0.276 5.117 0.117 5.292 0.043C5.468 -0.03 5.668 -0.009 5.827 0.1L9.001 2.29L12.176 0.1C12.334 -0.009 12.535 -0.03 12.71 0.043ZM5.626 9.001C5.626 8.106 5.982 7.248 6.615 6.615C7.248 5.982 8.106 5.626 9.001 5.626C9.896 5.626 10.755 5.982 11.388 6.615C12.021 7.248 12.376 8.106 12.376 9.001C12.376 9.896 12.021 10.755 11.388 11.388C10.755 12.021 9.896 12.376 9.001 12.376C8.106 12.376 7.248 12.021 6.615 11.388C5.982 10.755 5.626 9.896 5.626 9.001ZM13.501 9.001C13.501 7.808 13.027 6.663 12.183 5.819C11.339 4.975 10.195 4.501 9.001 4.501C7.808 4.501 6.663 4.975 5.819 5.819C4.975 6.663 4.501 7.808 4.501 9.001C4.501 10.195 4.975 11.339 5.819 12.183C6.663 13.027 7.808 13.501 9.001 13.501C10.195 13.501 11.339 13.027 12.183 12.183C13.027 11.339 13.501 10.195 13.501 9.001Z',
      },
    },
    {
      id: 'pores',
      title: 'Lỗ chân lông to',
      desc: 'Bít tắc bã nhờn',
      iconName: 'apps',
      iconBg: '#EFF6FF',
      iconColor: '#3B82F6',
    },
  ];

  const defaultSensitivityOptions: QuizOption[] = [
    {
      id: 'high',
      title: 'Rất nhạy cảm',
      desc: 'Dễ phản ứng với mỹ phẩm',
      iconName: 'warning',
      iconBg: '#FEE2E2',
      iconColor: '#EF4444',
      svgIcon: {
        viewBox: '0 0 18 15.75',
        width: 19,
        height: 16.6,
        d: 'M8.999 0C9.498 0 9.958 0.264 10.212 0.696L17.805 13.634C18.062 14.07 18.062 14.607 17.812 15.043C17.563 15.479 17.095 15.75 16.592 15.75H1.405C0.902 15.75 0.435 15.479 0.185 15.043C-0.065 14.607 -0.061 14.066 0.192 13.634L7.786 0.696C8.039 0.264 8.499 0 8.999 0ZM8.999 4.5C8.531 4.5 8.155 4.876 8.155 5.344V9.281C8.155 9.749 8.531 10.125 8.999 10.125C9.466 10.125 9.842 9.749 9.842 9.281V5.344C9.842 4.876 9.466 4.5 8.999 4.5ZM10.124 12.375C10.124 12.077 10.005 11.79 9.794 11.58C9.583 11.369 9.297 11.25 8.999 11.25C8.7 11.25 8.414 11.369 8.203 11.58C7.992 11.79 7.874 12.077 7.874 12.375C7.874 12.673 7.992 12.96 8.203 13.17C8.414 13.381 8.7 13.5 8.999 13.5C9.297 13.5 9.583 13.381 9.794 13.17C10.005 12.96 10.124 12.673 10.124 12.375Z',
      },
    },
    {
      id: 'medium',
      title: 'Hơi nhạy cảm',
      desc: 'Thỉnh thoảng kích ứng nhẹ',
      iconName: 'thermometer',
      iconBg: '#FFEDD5',
      iconColor: '#F97316',
      svgIcon: {
        viewBox: '0 0 10.13 18',
        width: 11.2,
        height: 20,
        d: 'M5.063 2.25C4.131 2.25 3.375 3.006 3.375 3.938V9.721C3.375 10.329 3.125 10.842 2.837 11.215C2.468 11.693 2.25 12.287 2.25 12.938C2.25 14.491 3.509 15.75 5.063 15.75C6.616 15.75 7.875 14.491 7.875 12.938C7.875 12.287 7.657 11.693 7.288 11.218C7 10.846 6.75 10.332 6.75 9.724V3.938C6.75 3.006 5.994 2.25 5.063 2.25ZM1.125 3.938C1.125 1.765 2.886 0 5.063 0C7.239 0 9 1.761 9 3.938V9.721C9 9.724 9.004 9.731 9.007 9.742C9.014 9.763 9.035 9.798 9.067 9.84C9.731 10.698 10.125 11.774 10.125 12.938C10.125 15.732 7.857 18 5.063 18C2.268 18 0 15.732 0 12.938C0 11.77 0.394 10.695 1.058 9.84C1.09 9.798 1.111 9.763 1.118 9.742C1.121 9.731 1.125 9.724 1.125 9.721V3.938ZM6.75 12.938C6.75 13.869 5.994 14.625 5.063 14.625C4.131 14.625 3.375 13.869 3.375 12.938C3.375 12.203 3.846 11.577 4.5 11.345V7.313C4.5 7.003 4.753 6.75 5.063 6.75C5.372 6.75 5.625 7.003 5.625 7.313V11.345C6.279 11.577 6.75 12.203 6.75 12.938Z',
      },
    },
    {
      id: 'normal',
      title: 'Da thường',
      desc: 'Hợp với hầu hết sản phẩm',
      iconName: 'checkmark-circle',
      iconBg: '#DCFCE7',
      iconColor: '#22C55E',
      svgIcon: {
        viewBox: '0 0 18 18',
        width: 20,
        height: 20,
        d: 'M9 18C11.387 18 13.676 17.052 15.364 15.364C17.052 13.676 18 11.387 18 9C18 6.613 17.052 4.324 15.364 2.636C13.676 0.948 11.387 0 9 0C6.613 0 4.324 0.948 2.636 2.636C0.948 4.324 0 6.613 0 9C0 11.387 0.948 13.676 2.636 15.364C4.324 17.052 6.613 18 9 18ZM12.973 7.348L8.473 11.848C8.142 12.178 7.608 12.178 7.281 11.848L5.031 9.598C4.7 9.267 4.7 8.733 5.031 8.406C5.361 8.079 5.896 8.075 6.223 8.406L7.875 10.058L11.777 6.152C12.108 5.822 12.642 5.822 12.969 6.152C13.296 6.483 13.3 7.017 12.969 7.344L12.973 7.348Z',
      },
    },
    {
      id: 'unsure',
      title: 'Không chắc',
      desc: 'Cần hỗ trợ xác định',
      iconName: 'help',
      iconBg: '#F3F4F6',
      iconColor: '#6B7280',
      svgIcon: {
        viewBox: '0 0 10.13 15.75',
        width: 11.5,
        height: 18,
        d: 'M2.25 4.5C2.25 3.259 3.259 2.25 4.5 2.25H5.625C6.866 2.25 7.875 3.259 7.875 4.5V4.627C7.875 5.393 7.485 6.107 6.841 6.518L5.358 7.471C4.472 8.04 3.938 9.021 3.938 10.072V10.125C3.938 10.747 4.44 11.25 5.063 11.25C5.685 11.25 6.188 10.747 6.188 10.125V10.076C6.188 9.788 6.335 9.52 6.574 9.366L8.058 8.413C9.345 7.583 10.125 6.159 10.125 4.627V4.5C10.125 2.014 8.111 0 5.625 0H4.5C2.014 0 0 2.014 0 4.5C0 5.122 0.503 5.625 1.125 5.625C1.747 5.625 2.25 5.122 2.25 4.5ZM5.063 15.75C5.435 15.75 5.793 15.602 6.057 15.338C6.321 15.074 6.469 14.717 6.469 14.344C6.469 13.971 6.321 13.613 6.057 13.349C5.793 13.086 5.435 12.938 5.063 12.938C4.69 12.938 4.332 13.086 4.068 13.349C3.804 13.613 3.656 13.971 3.656 14.344C3.656 14.717 3.804 15.074 4.068 15.338C4.332 15.602 4.69 15.75 5.063 15.75Z',
      },
    },
  ];

  const defaultLifestyleOptions: QuizOption[] = [
    { id: 'stress', title: 'Căng thẳng', desc: 'Áp lực công việc, lo âu hằng ngày', iconName: 'pulse-outline', iconBg: '#FEF2F2', iconColor: '#DC2626' },
    { id: 'sleep', title: 'Giấc ngủ', desc: 'Ngủ dưới 7 tiếng hoặc giờ giấc thất thường', iconName: 'moon-outline', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { id: 'sun', title: 'Ánh nắng', desc: 'Hoạt động ngoài trời, tiếp xúc nhiều tia UV', iconName: 'sunny-outline', iconBg: '#FEFCE8', iconColor: '#CA8A04' },
    { id: 'diet', title: 'Chế độ ăn', desc: 'Đồ ngọt, cay nóng hoặc thực phẩm chế biến sẵn', iconName: 'restaurant-outline', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  const defaultGoalOptions: QuizOption[] = [
    { id: 'g1', title: 'Da sạch mụn, đều màu', desc: 'Kiểm soát bã nhờn và thâm sau mụn', iconName: 'checkmark-done-circle-outline', iconBg: '#FEF2F2', iconColor: '#DC2626' },
    { id: 'g2', title: 'Cấp ẩm căng bóng Glass Skin', desc: 'Tăng cường hàng rào giữ nước', iconName: 'water-outline', iconBg: '#EFF6FF', iconColor: '#2563EB' },
    { id: 'g3', title: 'Chống lão hóa & Nâng cơ', desc: 'Làm mờ nếp nhăn và săn chắc da', iconName: 'trending-up-outline', iconBg: '#FEFCE8', iconColor: '#CA8A04' },
    { id: 'g4', title: 'Phục hồi da nhạy cảm', desc: 'Làm dịu và củng cố màng bảo vệ', iconName: 'shield-outline', iconBg: '#F0FDF4', iconColor: '#16A34A' },
  ];

  const mergeRemoteOptions = (
    groupKey: RemoteQuizGroupKey,
    fallback: QuizOption[]
  ): QuizOption[] => {
    const remoteRows = quizOptions
      .filter(o => o.groupKey === groupKey)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (remoteRows.length === 0) return fallback;

    return remoteRows.map(row => {
      const matched = fallback.find(
        d =>
          d.id.toLowerCase() === row.code.toLowerCase() ||
          d.title.toLowerCase() === row.title.toLowerCase()
      );
      if (matched) {
        return {
          ...matched,
          id: row.code || matched.id,
          title: row.title,
          desc: row.description || matched.desc,
        };
      }
      return {
        id: row.code || row.id,
        title: row.title,
        desc: row.description || undefined,
        iconName: 'sparkles-outline' as keyof typeof Ionicons.glyphMap,
        iconBg: '#E6FDF8',
        iconColor: '#0D9488',
      };
    });
  };

  const skinTypeOptions = useMemo(
    () => mergeRemoteOptions('skin_type', defaultSkinTypeOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizOptions]
  );
  const concernOptions = useMemo(
    () => mergeRemoteOptions('main_concern', defaultConcernOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizOptions]
  );
  const sensitivityOptions = useMemo(
    () => mergeRemoteOptions('sensitivity', defaultSensitivityOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizOptions]
  );
  const lifestyleOptions = useMemo(
    () => mergeRemoteOptions('lifestyle', defaultLifestyleOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizOptions]
  );
  const goalOptions = useMemo(
    () => mergeRemoteOptions('goals', defaultGoalOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizOptions]
  );

  const toggleMultiSelect = (list: string[], setList: (val: string[]) => void, item: string) => {
    setErrorText('');
    if (list.includes(item)) {
      setList(list.filter(c => c !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleNext = () => {
    if (step === 1) {
      if (!selectedSkinType) {
        setErrorText('Vui lòng chọn loại da của bạn');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (selectedConcerns.length === 0) {
        setErrorText('Vui lòng chọn ít nhất một vấn đề');
        return;
      }
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    } else if (step === 4) {
      setStep(5);
    } else if (step === 5) {
      const mappedSensitivity: 'Thấp' | 'Trung bình' | 'Cao' =
        selectedSensitivity === 'Rất nhạy cảm'
          ? 'Cao'
          : selectedSensitivity === 'Da thường'
            ? 'Thấp'
            : 'Trung bình';
      updateUser({
        skinType: selectedSkinType,
        concerns: selectedConcerns,
        sensitivity: mappedSensitivity,
        lifestyle: selectedLifestyles,
        goals: selectedGoal,
      });
      setCurrentScreen(isAuthenticated ? 'main' : 'login');
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      setCurrentScreen(isAuthenticated ? 'main' : 'welcome');
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={handleBack} 
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.stepText}>Bước {step}/5</Text>
      </View>

      {/* Progress Bar 8px rounded */}
      <View style={styles.progressContainer}>
        <View style={[styles.progressBar, { width: `${(step / 5) * 100}%` }]} />
      </View>

      <ScrollView 
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Da của bạn thuộc loại nào?</Text>
              <Text style={styles.questionSubtitle}>Chọn đáp án mô tả đúng nhất làn da của bạn</Text>
            </View>

            <View style={styles.optionsSection}>
              {skinTypeOptions.map(option => {
                const isSelected = selectedSkinType === option.title;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedSkinType(option.title);
                      setErrorText('');
                    }}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }]}>
                      {option.svgIcon ? (
                        <Svg
                          width={option.svgIcon.width}
                          height={option.svgIcon.height}
                          viewBox={option.svgIcon.viewBox}
                        >
                          <Path
                            d={option.svgIcon.d}
                            fill={option.iconColor}
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </Svg>
                      ) : (
                        <Ionicons name={option.iconName} size={22} color={option.iconColor} />
                      )}
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Mối quan tâm chính của bạn là gì?</Text>
              <Text style={styles.questionSubtitle}>
                Chọn tất cả đáp án phù hợp để chúng tôi cá nhân hóa chu trình dưỡng da cho bạn
              </Text>
            </View>

            <View style={styles.optionsSection}>
              {concernOptions.map(option => {
                const isSelected = selectedConcerns.includes(option.title);
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => toggleMultiSelect(selectedConcerns, setSelectedConcerns, option.title)}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, styles.iconCircleRound, { backgroundColor: option.iconBg }]}>
                      {option.svgIcon ? (
                        <Svg
                          width={option.svgIcon.width}
                          height={option.svgIcon.height}
                          viewBox={option.svgIcon.viewBox}
                        >
                          <Path
                            d={option.svgIcon.d}
                            fill={option.iconColor}
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </Svg>
                      ) : (
                        <Ionicons name={option.iconName} size={22} color={option.iconColor} />
                      )}
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Da bạn nhạy cảm ở mức nào?</Text>
              <Text style={styles.questionSubtitle}>Điều này giúp chúng tôi gợi ý sản phẩm phù hợp với loại da của bạn.</Text>
            </View>

            <View style={styles.optionsSection}>
              {sensitivityOptions.map(option => {
                const isSelected = selectedSensitivity === option.title;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedSensitivity(option.title);
                      setErrorText('');
                    }}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, styles.iconCircleRound, { backgroundColor: option.iconBg }]}>
                      {option.svgIcon ? (
                        <Svg
                          width={option.svgIcon.width}
                          height={option.svgIcon.height}
                          viewBox={option.svgIcon.viewBox}
                        >
                          <Path
                            d={option.svgIcon.d}
                            fill={option.iconColor}
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </Svg>
                      ) : (
                        <Ionicons name={option.iconName} size={22} color={option.iconColor} />
                      )}
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 4 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Điều gì ảnh hưởng đến da bạn?</Text>
              <Text style={styles.questionSubtitle}>Chọn tất cả yếu tố lối sống ảnh hưởng đến sức khỏe làn da</Text>
            </View>

            <View style={styles.optionsSection}>
              {lifestyleOptions.map(option => {
                const isSelected = selectedLifestyles.includes(option.title);
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => toggleMultiSelect(selectedLifestyles, setSelectedLifestyles, option.title)}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }]}>
                      {option.svgIcon ? (
                        <Svg
                          width={option.svgIcon.width}
                          height={option.svgIcon.height}
                          viewBox={option.svgIcon.viewBox}
                        >
                          <Path
                            d={option.svgIcon.d}
                            fill={option.iconColor}
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </Svg>
                      ) : (
                        <Ionicons name={option.iconName} size={22} color={option.iconColor} />
                      )}
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                      {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 5 && (
          <>
            <View style={styles.questionSection}>
              <Text style={styles.questionTitle}>Mục tiêu chăm sóc da của bạn?</Text>
              <Text style={styles.questionSubtitle}>AI sẽ thiết kế lộ trình đạt được mục tiêu trong 30 ngày</Text>
            </View>

            <View style={styles.optionsSection}>
              {goalOptions.map(option => {
                const isSelected = selectedGoal === option.title;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      setSelectedGoal(option.title);
                      setErrorText('');
                    }}
                    style={[styles.optionCard, isSelected && styles.optionCardSelected]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: option.iconBg }]}>
                      {option.svgIcon ? (
                        <Svg
                          width={option.svgIcon.width}
                          height={option.svgIcon.height}
                          viewBox={option.svgIcon.viewBox}
                        >
                          <Path
                            d={option.svgIcon.d}
                            fill={option.iconColor}
                            fillRule="evenodd"
                            clipRule="evenodd"
                          />
                        </Svg>
                      ) : (
                        <Ionicons name={option.iconName} size={22} color={option.iconColor} />
                      )}
                    </View>
                    <View style={styles.optionTextContainer}>
                      <Text style={[styles.optionTitle, isSelected && styles.optionTitleSelected]}>{option.title}</Text>
                      <Text style={styles.optionDesc}>{option.desc}</Text>
                    </View>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                      {isSelected && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        {(() => {
          const canContinue =
            (step === 1 && Boolean(selectedSkinType)) ||
            (step === 2 && selectedConcerns.length > 0) ||
            (step === 3 && Boolean(selectedSensitivity)) ||
            (step === 4 && selectedLifestyles.length > 0) ||
            (step === 5 && Boolean(selectedGoal));

          return (
            <>
              <Button
                title={
                  step === 5
                    ? isAuthenticated
                      ? 'Hoàn tất & Lưu hồ sơ'
                      : 'Hoàn tất & Đăng nhập'
                    : 'Tiếp tục'
                }
                size="lg"
                disabled={!canContinue}
                onPress={handleNext}
                style={styles.continueButton}
              />
              {errorText ? (
                <Text style={styles.errorBanner}>{errorText}</Text>
              ) : !canContinue ? (
                <Text style={styles.helperHint}>Vui lòng chọn ít nhất một vấn đề</Text>
              ) : null}
            </>
          );
        })()}
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.medium,
    color: '#6B7280',
    fontWeight: '500',
  },
  progressContainer: {
    height: 8,
    backgroundColor: '#F3F4F6',
    marginHorizontal: 24,
    borderRadius: 9999,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#55DBBA',
    borderRadius: 9999,
  },
  contentContainer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  questionSection: {
    marginVertical: 16,
  },
  questionTitle: {
    fontSize: 24,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  questionSubtitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    lineHeight: 20,
  },
  optionsSection: {
    gap: 12,
    marginTop: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F3F4F6',
    borderRadius: 16,
    padding: 16,
    minHeight: 88,
  },
  optionCardSelected: {
    borderColor: '#55DBBA',
    backgroundColor: 'rgba(85, 219, 186, 0.05)',
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  iconCircleRound: {
    borderRadius: 24,
  },
  iconCircleSelected: {
    backgroundColor: 'rgba(85, 219, 186, 0.1)',
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  optionTitleSelected: {
    color: '#37C6A3',
  },
  optionDesc: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
    lineHeight: 18,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: '#55DBBA',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#55DBBA',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#55DBBA',
    borderColor: '#55DBBA',
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 18,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  continueButton: {
    width: '100%',
    height: 56,
    borderRadius: 16,
  },
  errorBanner: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: '#EF4444',
  },
  helperHint: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: '#6B7280',
  },
});
